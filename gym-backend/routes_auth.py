from datetime import date
from typing import Optional

import pymysql
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import create_token, current_user, hash_password, verify_password
from db import execute, get_connection, query

router = APIRouter(prefix="/api")


class LoginIn(BaseModel):
    email: str
    password: str


class ActivateIn(BaseModel):
    email: str
    password: str


class RegisterIn(BaseModel):
    first_name: str
    last_name: str
    email: str
    phone_number: str
    password: str
    gym_id: int
    membership_plan_id: int
    training_plan_id: Optional[int] = None
    payment_method_id: int
    gender: str


ACCOUNT_SQL = """
SELECT a.Account_ID, a.Email, a.Password_Hash, a.Role, a.Status, a.Member_ID, a.Trainer_ID,
       COALESCE(a.Gym_ID, m.Gym_ID, t.Gym_ID) AS Gym_ID
FROM USER_ACCOUNT a
LEFT JOIN MEMBER m ON a.Member_ID = m.Member_ID
LEFT JOIN TRAINER t ON a.Trainer_ID = t.Trainer_ID
"""


def to_user(a: dict) -> dict:
    return {
        "account_id": a["Account_ID"],
        "email": a["Email"],
        "role": a["Role"],
        "gym_id": a["Gym_ID"],
        "member_id": a["Member_ID"],
        "trainer_id": a["Trainer_ID"],
    }


def session_for(a: dict) -> dict:
    user = to_user(a)
    return {"token": create_token(user), "user": user}


@router.post("/auth/login")
def login(body: LoginIn):
    rows = query(ACCOUNT_SQL + " WHERE a.Email = %s", (body.email.strip().lower(),))
    if not rows or not verify_password(body.password, rows[0]["Password_Hash"]):
        if rows and rows[0]["Status"] == "invited":
            raise HTTPException(status_code=403, detail="Account not activated yet. Use the activation page.")
        raise HTTPException(status_code=401, detail="Wrong email or password")
    return session_for(rows[0])


@router.post("/auth/register")
def register(body: RegisterIn):
    email = body.email.strip().lower()
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    if body.gender not in ["Female", "Male", "Other"]:
        raise HTTPException(status_code=400, detail="Please choose Female, Male, or Other")
    plan = query("SELECT Gym_ID, Duration_Months FROM MEMBERSHIP_PLAN WHERE Membership_Plan_ID = %s", (body.membership_plan_id,))
    if not plan or plan[0]["Gym_ID"] != body.gym_id:
        raise HTTPException(status_code=400, detail="That membership plan does not belong to this gym")
    if body.training_plan_id is not None:
        tplan = query("SELECT Gym_ID FROM TRAINING_PLAN WHERE Training_Plan_ID = %s", (body.training_plan_id,))
        if not tplan or tplan[0]["Gym_ID"] != body.gym_id:
            raise HTTPException(status_code=400, detail="That training plan does not belong to this gym")

    conn = get_connection()
    try:
        conn.autocommit(False)
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO MEMBER (First_Name, Last_Name, Email, Phone_Number, Membership_Start_Date,
                                       Gym_ID, Membership_Plan_ID, Training_Plan_ID, Payment_Method_ID,
                                       Gender, Membership_End_Date, QR_Token)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                           DATE_ADD(%s, INTERVAL %s MONTH), UUID())""",
                (body.first_name.strip(), body.last_name.strip(), email, body.phone_number.strip(),
                 date.today(), body.gym_id, body.membership_plan_id, body.training_plan_id,
                 body.payment_method_id, body.gender, date.today(), plan[0]["Duration_Months"]),
            )
            member_id = cur.lastrowid
            cur.execute(
                "INSERT INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Member_ID) VALUES (%s, %s, 'member', 'active', %s)",
                (email, hash_password(body.password), member_id),
            )
        conn.commit()
    except pymysql.err.IntegrityError:
        conn.rollback()
        raise HTTPException(
            status_code=400,
            detail="Could not register: the email is already used, or this gym does not accept that payment method",
        )
    finally:
        conn.close()

    rows = query(ACCOUNT_SQL + " WHERE a.Email = %s", (email,))
    return session_for(rows[0])


@router.post("/auth/activate")
def activate(body: ActivateIn):
    email = body.email.strip().lower()
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    rows = query(
        ACCOUNT_SQL + " WHERE a.Email = %s AND a.Role = 'trainer' AND a.Status = 'invited'", (email,)
    )
    if not rows:
        raise HTTPException(status_code=404, detail="No pending invitation for this email")
    execute(
        "UPDATE USER_ACCOUNT SET Password_Hash = %s, Status = 'active' WHERE Account_ID = %s",
        (hash_password(body.password), rows[0]["Account_ID"]),
    )
    rows[0]["Status"] = "active"
    return session_for(rows[0])


@router.get("/auth/me")
def me(user: dict = Depends(current_user)):
    return user


# ---- public data for the sign-up form ----


@router.get("/public/gyms")
def public_gyms():
    return query("SELECT Gym_ID, Name, Location FROM GYM ORDER BY Name")


@router.get("/public/gyms/{gym_id}/options")
def public_options(gym_id: int):
    return {
        "membership_plans": query(
            "SELECT Membership_Plan_ID, Plan_Name, Duration_Months, Price FROM MEMBERSHIP_PLAN WHERE Gym_ID = %s",
            (gym_id,),
        ),
        "training_plans": query(
            "SELECT Training_Plan_ID, Plan_Name, Price, Description FROM TRAINING_PLAN WHERE Gym_ID = %s",
            (gym_id,),
        ),
        "payment_methods": query(
            """SELECT pm.Payment_Method_ID, pm.Method_Name
               FROM GYM_PAYMENT_METHOD gpm
               JOIN PAYMENT_METHOD pm ON gpm.Payment_Method_ID = pm.Payment_Method_ID
               WHERE gpm.Gym_ID = %s""",
            (gym_id,),
        ),
    }
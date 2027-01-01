from datetime import date
from typing import Optional

import pymysql
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import require_role
from db import execute, query

router = APIRouter(prefix="/api/manager", tags=["manager"])
manager_only = require_role("manager")


# ---------------------------------------------------------------- helpers


def fail(detail: str, code: int = 400):
    raise HTTPException(status_code=code, detail=detail)


def run(sql, params=None, msg="Not allowed: the data is invalid or still in use"):
    """Run a write statement; turn database errors into a friendly 400."""
    try:
        return execute(sql, params)
    except pymysql.MySQLError as exc:
        # Messages raised by our own triggers (SIGNAL 45000 -> error 1644) are written for people.
        if exc.args and exc.args[0] == 1644 and len(exc.args) > 1:
            fail(str(exc.args[1]))
        fail(msg)


def gym_row(table: str, id_col: str, row_id: int, gym_id: int, label: str) -> dict:
    rows = query(f"SELECT * FROM {table} WHERE {id_col} = %s AND Gym_ID = %s", (row_id, gym_id))
    if not rows:
        fail(f"{label} not found in your gym", 404)
    return rows[0]


def check_plans(gym_id: int, membership_plan_id: int, training_plan_id: Optional[int]):
    if not query(
        "SELECT 1 FROM MEMBERSHIP_PLAN WHERE Membership_Plan_ID = %s AND Gym_ID = %s",
        (membership_plan_id, gym_id),
    ):
        fail("That membership plan does not belong to your gym")
    if training_plan_id is not None and not query(
        "SELECT 1 FROM TRAINING_PLAN WHERE Training_Plan_ID = %s AND Gym_ID = %s",
        (training_plan_id, gym_id),
    ):
        fail("That training plan does not belong to your gym")


# ---------------------------------------------------------------- dashboard (Q4, Q10, Q12, Q15, Q17, Q18)


@router.get("/dashboard")
def dashboard(user: dict = Depends(manager_only)):
    g = user["gym_id"]

    def count(sql):
        return query(sql, (g,))[0]["n"]

    gym = query("SELECT Name, Location FROM GYM WHERE Gym_ID = %s", (g,))
    revenue = query("SELECT COALESCE(SUM(Amount), 0) AS n FROM PAYMENT WHERE Gym_ID = %s", (g,))[0]["n"]
    return {
        "gym": gym[0] if gym else None,
        "stats": {
            "members": count("SELECT COUNT(Member_ID) AS n FROM MEMBER WHERE Gym_ID = %s"),
            "trainers": count("SELECT COUNT(*) AS n FROM TRAINER WHERE Gym_ID = %s"),
            "rooms": count("SELECT COUNT(*) AS n FROM ROOM WHERE Gym_ID = %s"),
            "revenue": revenue,
            "members_without_training_plan": count(
                "SELECT COUNT(*) AS n FROM MEMBER WHERE Gym_ID = %s AND Training_Plan_ID IS NULL"
            ),
            "equipment_under_repair": count(
                """SELECT COUNT(*) AS n FROM EQUIPMENT e JOIN ROOM r ON e.Room_ID = r.Room_ID
                   WHERE r.Gym_ID = %s AND e.Maintenance_Status = 'Under Repair'"""
            ),
            "trainers_without_clients": count(
                """SELECT COUNT(*) AS n FROM TRAINER WHERE Gym_ID = %s
                   AND Trainer_ID NOT IN (SELECT Trainer_ID FROM TRAINER_MEMBER WHERE End_Date IS NULL)"""
            ),
            "members_never_used_a_room": count(
                """SELECT COUNT(*) AS n FROM MEMBER WHERE Gym_ID = %s
                   AND Member_ID NOT IN (SELECT Member_ID FROM ROOM_MEMBER)"""
            ),
        },
        "revenue_by_month": query(
            """SELECT DATE_FORMAT(Payment_Date, '%%Y-%%m') AS month, SUM(Amount) AS total
               FROM PAYMENT WHERE Gym_ID = %s GROUP BY month ORDER BY month""",
            (g,),
        ),
        "top_members": query(
            """SELECT m.Member_ID, CONCAT(m.First_Name, ' ', m.Last_Name) AS Name, SUM(p.Amount) AS Total
               FROM PAYMENT p JOIN MEMBER m ON p.Member_ID = m.Member_ID
               WHERE p.Gym_ID = %s GROUP BY m.Member_ID, Name ORDER BY Total DESC LIMIT 5""",
            (g,),
        ),
    }


# ---------------------------------------------------------------- members (Q1, Q6, Q7, Q10, Q11, Q12)

MEMBER_SQL = """
SELECT m.Member_ID, m.First_Name, m.Last_Name, m.Email, m.Phone_Number, m.Membership_Start_Date,
       m.Membership_Plan_ID, m.Training_Plan_ID, m.Payment_Method_ID,
       mp.Plan_Name AS Membership_Plan, mp.Duration_Months,
       COALESCE(m.Membership_End_Date, DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH)) AS Membership_End_Date,
       tp.Plan_Name AS Training_Plan, pm.Method_Name AS Payment_Method,
       (SELECT GROUP_CONCAT(CONCAT(t.First_Name, ' ', t.Last_Name) SEPARATOR ', ')
          FROM TRAINER_MEMBER tm JOIN TRAINER t ON tm.Trainer_ID = t.Trainer_ID
         WHERE tm.Member_ID = m.Member_ID AND tm.End_Date IS NULL) AS Current_Trainers,
       (SELECT COALESCE(SUM(p.Amount), 0) FROM PAYMENT p WHERE p.Member_ID = m.Member_ID) AS Total_Paid
FROM MEMBER m
JOIN MEMBERSHIP_PLAN mp ON m.Membership_Plan_ID = mp.Membership_Plan_ID
LEFT JOIN TRAINING_PLAN tp ON m.Training_Plan_ID = tp.Training_Plan_ID
JOIN PAYMENT_METHOD pm ON m.Payment_Method_ID = pm.Payment_Method_ID
WHERE m.Gym_ID = %s
"""

MEMBER_VIEWS = {
    "all": "",
    "noTraining": " AND m.Training_Plan_ID IS NULL",  # Q10
    "long": " AND mp.Duration_Months >= 12",  # Q11
    "noRoom": " AND m.Member_ID NOT IN (SELECT Member_ID FROM ROOM_MEMBER)",  # Q12
}


@router.get("/members")
def list_members(view: str = "all", user: dict = Depends(manager_only)):
    if view not in MEMBER_VIEWS:
        fail("Unknown view")
    return query(MEMBER_SQL + MEMBER_VIEWS[view] + " ORDER BY m.Last_Name, m.First_Name", (user["gym_id"],))


class MemberUpdate(BaseModel):
    first_name: str
    last_name: str
    phone_number: str
    membership_plan_id: int
    training_plan_id: Optional[int] = None
    payment_method_id: int


@router.put("/members/{member_id}")
def update_member(member_id: int, body: MemberUpdate, user: dict = Depends(manager_only)):
    g = user["gym_id"]
    gym_row("MEMBER", "Member_ID", member_id, g, "Member")
    check_plans(g, body.membership_plan_id, body.training_plan_id)
    duration = query("SELECT Duration_Months FROM MEMBERSHIP_PLAN WHERE Membership_Plan_ID=%s AND Gym_ID=%s", (body.membership_plan_id, g))[0]["Duration_Months"]
    run(
        """UPDATE MEMBER SET First_Name = %s, Last_Name = %s, Phone_Number = %s,
                  Membership_Plan_ID = %s, Training_Plan_ID = %s, Payment_Method_ID = %s,
                  Membership_End_Date = DATE_ADD(Membership_Start_Date, INTERVAL %s MONTH)
           WHERE Member_ID = %s""",
        (body.first_name.strip(), body.last_name.strip(), body.phone_number.strip(),
         body.membership_plan_id, body.training_plan_id, body.payment_method_id, duration, member_id),
        msg="Could not save: check that this gym accepts that payment method",
    )
    if body.training_plan_id is None:
        # rule: a trainer can only be assigned to a member with a training plan
        execute(
            """UPDATE TRAINER_MEMBER SET End_Date = GREATEST(CURDATE(), Start_Date)
               WHERE Member_ID = %s AND End_Date IS NULL""",
            (member_id,),
        )
    return {"ok": True}


@router.delete("/members/{member_id}")
def delete_member(member_id: int, user: dict = Depends(manager_only)):
    gym_row("MEMBER", "Member_ID", member_id, user["gym_id"], "Member")
    run(
        "DELETE FROM MEMBER WHERE Member_ID = %s",
        (member_id,),
        msg="This member still has payments, room visits or trainer history, so they cannot be deleted",
    )
    return {"ok": True}


@router.get("/members/{member_id}/trainer-history")  # Q7
def trainer_history(member_id: int, user: dict = Depends(manager_only)):
    gym_row("MEMBER", "Member_ID", member_id, user["gym_id"], "Member")
    return query(
        """SELECT tm.Assignment_ID, tm.Trainer_ID, CONCAT(t.First_Name, ' ', t.Last_Name) AS Trainer_Name,
                  tm.Start_Date, tm.End_Date
           FROM TRAINER_MEMBER tm JOIN TRAINER t ON tm.Trainer_ID = t.Trainer_ID
           WHERE tm.Member_ID = %s ORDER BY tm.Start_Date DESC""",
        (member_id,),
    )


@router.get("/members/{member_id}/suggested-amount")
def suggested_amount(member_id: int, user: dict = Depends(manager_only)):
    gym_row("MEMBER", "Member_ID", member_id, user["gym_id"], "Member")
    row = query(
        """SELECT mp.Price + COALESCE(tp.Price, 0) AS amount
           FROM MEMBER m JOIN MEMBERSHIP_PLAN mp ON m.Membership_Plan_ID = mp.Membership_Plan_ID
           LEFT JOIN TRAINING_PLAN tp ON m.Training_Plan_ID = tp.Training_Plan_ID
           WHERE m.Member_ID = %s""",
        (member_id,),
    )[0]
    discount = query("SELECT Discount_Percent FROM MEMBER_DISCOUNT WHERE Member_ID=%s AND Status='Available' ORDER BY Created_At LIMIT 1", (member_id,))
    percent = float(discount[0]["Discount_Percent"]) if discount else 0
    return {"amount": row["amount"], "discount_percent": percent, "after_discount": round(float(row["amount"]) * (1-percent/100), 2)}


# ---------------------------------------------------------------- trainer assignments (Q6, Q7)


class AssignIn(BaseModel):
    trainer_id: int
    member_id: int


@router.get("/assignments")
def list_assignments(user: dict = Depends(manager_only)):
    return query(
        """SELECT tm.Assignment_ID, tm.Start_Date, tm.End_Date,
                  t.Trainer_ID, CONCAT(t.First_Name, ' ', t.Last_Name) AS Trainer_Name,
                  m.Member_ID, CONCAT(m.First_Name, ' ', m.Last_Name) AS Member_Name
           FROM TRAINER_MEMBER tm
           JOIN TRAINER t ON tm.Trainer_ID = t.Trainer_ID
           JOIN MEMBER m ON tm.Member_ID = m.Member_ID
           WHERE m.Gym_ID = %s
           ORDER BY (tm.End_Date IS NULL) DESC, tm.Start_Date DESC""",
        (user["gym_id"],),
    )


@router.post("/assignments")
def create_assignment(body: AssignIn, user: dict = Depends(manager_only)):
    g = user["gym_id"]
    gym_row("TRAINER", "Trainer_ID", body.trainer_id, g, "Trainer")
    member = gym_row("MEMBER", "Member_ID", body.member_id, g, "Member")
    if member["Training_Plan_ID"] is None:
        fail("This member has no training plan, so a trainer cannot be assigned")
    if query(
        "SELECT 1 FROM TRAINER_MEMBER WHERE Trainer_ID = %s AND Member_ID = %s AND End_Date IS NULL",
        (body.trainer_id, body.member_id),
    ):
        fail("This trainer is already assigned to this member")
    new_id = run(
        "INSERT INTO TRAINER_MEMBER (Trainer_ID, Member_ID, Start_Date) VALUES (%s, %s, CURDATE())",
        (body.trainer_id, body.member_id),
    )
    return {"assignment_id": new_id}


@router.put("/assignments/{assignment_id}/end")
def end_assignment(assignment_id: int, user: dict = Depends(manager_only)):
    rows = query(
        """SELECT tm.Assignment_ID FROM TRAINER_MEMBER tm JOIN MEMBER m ON tm.Member_ID = m.Member_ID
           WHERE tm.Assignment_ID = %s AND m.Gym_ID = %s""",
        (assignment_id, user["gym_id"]),
    )
    if not rows:
        fail("Assignment not found in your gym", 404)
    run(
        """UPDATE TRAINER_MEMBER SET End_Date = GREATEST(CURDATE(), Start_Date)
           WHERE Assignment_ID = %s AND End_Date IS NULL""",
        (assignment_id,),
    )
    return {"ok": True}


# ---------------------------------------------------------------- trainers (Q5, Q15) + shifts


class TrainerIn(BaseModel):
    first_name: str
    last_name: str
    specialization: str
    phone_number: str
    email: str


class ShiftIn(BaseModel):
    day_of_week: str
    start_time: str  # "HH:MM"
    end_time: str  # "HH:MM"


class TrainerShiftIn(BaseModel):
    shift_id: int


@router.get("/trainers")
def list_trainers(user: dict = Depends(manager_only)):
    return query(
        """SELECT t.Trainer_ID, t.First_Name, t.Last_Name, t.Specialization, t.Phone_Number,
                  ua.Email, ua.Status,
                  (SELECT COUNT(*) FROM TRAINER_MEMBER tm
                    WHERE tm.Trainer_ID = t.Trainer_ID AND tm.End_Date IS NULL) AS Current_Clients,
                  (SELECT GROUP_CONCAT(CONCAT(s.Day_Of_Week, ' ', TIME_FORMAT(s.Start_Time, '%%H:%%i'), '-',
                                              TIME_FORMAT(s.End_Time, '%%H:%%i')) SEPARATOR ', ')
                     FROM TRAINER_SHIFT ts JOIN SHIFT s ON ts.Shift_ID = s.Shift_ID
                    WHERE ts.Trainer_ID = t.Trainer_ID) AS Shifts
           FROM TRAINER t LEFT JOIN USER_ACCOUNT ua ON ua.Trainer_ID = t.Trainer_ID
           WHERE t.Gym_ID = %s ORDER BY t.Last_Name, t.First_Name""",
        (user["gym_id"],),
    )


@router.post("/trainers")
def invite_trainer(body: TrainerIn, user: dict = Depends(manager_only)):
    email = body.email.strip().lower()
    if query("SELECT 1 FROM USER_ACCOUNT WHERE Email = %s", (email,)):
        fail("That email is already used by another account")
    trainer_id = run(
        """INSERT INTO TRAINER (First_Name, Last_Name, Specialization, Phone_Number, Gym_ID)
           VALUES (%s, %s, %s, %s, %s)""",
        (body.first_name.strip(), body.last_name.strip(), body.specialization.strip(),
         body.phone_number.strip(), user["gym_id"]),
    )
    run(
        "INSERT INTO USER_ACCOUNT (Email, Role, Status, Trainer_ID) VALUES (%s, 'trainer', 'invited', %s)",
        (email, trainer_id),
    )
    return {"trainer_id": trainer_id, "status": "invited"}


@router.delete("/trainers/{trainer_id}")
def delete_trainer(trainer_id: int, user: dict = Depends(manager_only)):
    gym_row("TRAINER", "Trainer_ID", trainer_id, user["gym_id"], "Trainer")
    run(
        "DELETE FROM TRAINER WHERE Trainer_ID = %s",
        (trainer_id,),
        msg="This trainer has assignment history, so they cannot be deleted",
    )
    return {"ok": True}


@router.get("/shifts")
def list_shifts(user: dict = Depends(manager_only)):
    return query(
        """SELECT Shift_ID, Day_Of_Week, TIME_FORMAT(Start_Time, '%%H:%%i') AS Start_Time,
                  TIME_FORMAT(End_Time, '%%H:%%i') AS End_Time
           FROM SHIFT ORDER BY FIELD(Day_Of_Week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday',
                                     'Friday', 'Saturday', 'Sunday'), Start_Time""",
        (),
    )


@router.post("/shifts")
def create_shift(body: ShiftIn, user: dict = Depends(manager_only)):
    new_id = run(
        "INSERT INTO SHIFT (Day_Of_Week, Start_Time, End_Time) VALUES (%s, %s, %s)",
        (body.day_of_week.strip(), body.start_time, body.end_time),
        msg="Invalid shift (use times like 08:00)",
    )
    return {"shift_id": new_id}


@router.get("/trainers/{trainer_id}/shifts")
def trainer_shift_ids(trainer_id: int, user: dict = Depends(manager_only)):
    gym_row("TRAINER", "Trainer_ID", trainer_id, user["gym_id"], "Trainer")
    return query("SELECT Shift_ID FROM TRAINER_SHIFT WHERE Trainer_ID = %s", (trainer_id,))


@router.post("/trainers/{trainer_id}/shifts")
def give_shift(trainer_id: int, body: TrainerShiftIn, user: dict = Depends(manager_only)):
    gym_row("TRAINER", "Trainer_ID", trainer_id, user["gym_id"], "Trainer")
    run(
        "INSERT IGNORE INTO TRAINER_SHIFT (Trainer_ID, Shift_ID) VALUES (%s, %s)",
        (trainer_id, body.shift_id),
        msg="That shift does not exist",
    )
    return {"ok": True}


@router.delete("/trainers/{trainer_id}/shifts/{shift_id}")
def remove_shift(trainer_id: int, shift_id: int, user: dict = Depends(manager_only)):
    gym_row("TRAINER", "Trainer_ID", trainer_id, user["gym_id"], "Trainer")
    run("DELETE FROM TRAINER_SHIFT WHERE Trainer_ID = %s AND Shift_ID = %s", (trainer_id, shift_id))
    return {"ok": True}


# ---------------------------------------------------------------- plans


class MembershipPlanIn(BaseModel):
    plan_name: str
    duration_months: int
    price: float


class TrainingPlanIn(BaseModel):
    plan_name: str
    price: float
    description: str


@router.get("/plans")
def list_plans(user: dict = Depends(manager_only)):
    g = user["gym_id"]
    return {
        "membership_plans": query(
            """SELECT Membership_Plan_ID, Plan_Name, Duration_Months, Price,
                      (SELECT COUNT(*) FROM MEMBER m WHERE m.Membership_Plan_ID = mp.Membership_Plan_ID) AS Subscribers
               FROM MEMBERSHIP_PLAN mp WHERE Gym_ID = %s ORDER BY Duration_Months""",
            (g,),
        ),
        "training_plans": query(
            """SELECT Training_Plan_ID, Plan_Name, Price, Description,
                      (SELECT COUNT(*) FROM MEMBER m WHERE m.Training_Plan_ID = tp.Training_Plan_ID) AS Subscribers
               FROM TRAINING_PLAN tp WHERE Gym_ID = %s ORDER BY Plan_Name""",
            (g,),
        ),
    }


@router.post("/plans/membership")
def add_membership_plan(body: MembershipPlanIn, user: dict = Depends(manager_only)):
    if body.duration_months < 1 or body.price < 0:
        fail("Duration must be at least 1 month and price cannot be negative")
    new_id = run(
        "INSERT INTO MEMBERSHIP_PLAN (Plan_Name, Duration_Months, Price, Gym_ID) VALUES (%s, %s, %s, %s)",
        (body.plan_name.strip(), body.duration_months, body.price, user["gym_id"]),
    )
    return {"id": new_id}


@router.put("/plans/membership/{plan_id}")
def edit_membership_plan(plan_id: int, body: MembershipPlanIn, user: dict = Depends(manager_only)):
    gym_row("MEMBERSHIP_PLAN", "Membership_Plan_ID", plan_id, user["gym_id"], "Plan")
    if body.duration_months < 1 or body.price < 0:
        fail("Duration must be at least 1 month and price cannot be negative")
    run(
        "UPDATE MEMBERSHIP_PLAN SET Plan_Name = %s, Duration_Months = %s, Price = %s WHERE Membership_Plan_ID = %s",
        (body.plan_name.strip(), body.duration_months, body.price, plan_id),
    )
    return {"ok": True}


@router.delete("/plans/membership/{plan_id}")
def delete_membership_plan(plan_id: int, user: dict = Depends(manager_only)):
    gym_row("MEMBERSHIP_PLAN", "Membership_Plan_ID", plan_id, user["gym_id"], "Plan")
    run(
        "DELETE FROM MEMBERSHIP_PLAN WHERE Membership_Plan_ID = %s",
        (plan_id,),
        msg="This plan still has members subscribed to it, so it cannot be deleted",
    )
    return {"ok": True}


@router.post("/plans/training")
def add_training_plan(body: TrainingPlanIn, user: dict = Depends(manager_only)):
    if body.price < 0:
        fail("Price cannot be negative")
    new_id = run(
        "INSERT INTO TRAINING_PLAN (Plan_Name, Price, Description, Gym_ID) VALUES (%s, %s, %s, %s)",
        (body.plan_name.strip(), body.price, body.description.strip(), user["gym_id"]),
    )
    return {"id": new_id}


@router.put("/plans/training/{plan_id}")
def edit_training_plan(plan_id: int, body: TrainingPlanIn, user: dict = Depends(manager_only)):
    gym_row("TRAINING_PLAN", "Training_Plan_ID", plan_id, user["gym_id"], "Plan")
    if body.price < 0:
        fail("Price cannot be negative")
    run(
        "UPDATE TRAINING_PLAN SET Plan_Name = %s, Price = %s, Description = %s WHERE Training_Plan_ID = %s",
        (body.plan_name.strip(), body.price, body.description.strip(), plan_id),
    )
    return {"ok": True}


@router.delete("/plans/training/{plan_id}")
def delete_training_plan(plan_id: int, user: dict = Depends(manager_only)):
    gym_row("TRAINING_PLAN", "Training_Plan_ID", plan_id, user["gym_id"], "Plan")
    run(
        "DELETE FROM TRAINING_PLAN WHERE Training_Plan_ID = %s",
        (plan_id,),
        msg="This plan still has members subscribed to it, so it cannot be deleted",
    )
    return {"ok": True}


# ---------------------------------------------------------------- payments (Q8, Q9, Q17)


class PaymentIn(BaseModel):
    member_id: int
    amount: float
    payment_method_id: int
    payment_date: Optional[date] = None


@router.get("/payments")  # Q9
def list_payments(user: dict = Depends(manager_only)):
    return query(
        """SELECT p.Payment_ID, p.Member_ID, m.First_Name, m.Last_Name, p.Amount, p.Payment_Date,
                  pm.Method_Name
           FROM PAYMENT p
           JOIN MEMBER m ON p.Member_ID = m.Member_ID
           JOIN PAYMENT_METHOD pm ON p.Payment_Method_ID = pm.Payment_Method_ID
           WHERE p.Gym_ID = %s ORDER BY p.Payment_Date DESC, p.Payment_ID DESC""",
        (user["gym_id"],),
    )


@router.get("/payment-totals")  # Q17
def payment_totals(user: dict = Depends(manager_only)):
    return query(
        """SELECT m.Member_ID, m.First_Name, m.Last_Name, COALESCE(SUM(p.Amount), 0) AS Total
           FROM MEMBER m LEFT JOIN PAYMENT p ON p.Member_ID = m.Member_ID
           WHERE m.Gym_ID = %s GROUP BY m.Member_ID, m.First_Name, m.Last_Name ORDER BY Total DESC""",
        (user["gym_id"],),
    )


@router.get("/payment-methods")  # Q8
def payment_methods(user: dict = Depends(manager_only)):
    return query(
        """SELECT pm.Payment_Method_ID, pm.Method_Name,
                  (gpm.Gym_ID IS NOT NULL) AS Accepted
           FROM PAYMENT_METHOD pm
           LEFT JOIN GYM_PAYMENT_METHOD gpm ON gpm.Payment_Method_ID = pm.Payment_Method_ID AND gpm.Gym_ID = %s
           ORDER BY pm.Method_Name""",
        (user["gym_id"],),
    )


@router.post("/payment-methods/{method_id}")
def accept_method(method_id: int, user: dict = Depends(manager_only)):
    run(
        "INSERT IGNORE INTO GYM_PAYMENT_METHOD (Gym_ID, Payment_Method_ID) VALUES (%s, %s)",
        (user["gym_id"], method_id),
        msg="That payment method does not exist",
    )
    return {"ok": True}


@router.delete("/payment-methods/{method_id}")
def stop_accepting_method(method_id: int, user: dict = Depends(manager_only)):
    run(
        "DELETE FROM GYM_PAYMENT_METHOD WHERE Gym_ID = %s AND Payment_Method_ID = %s",
        (user["gym_id"], method_id),
        msg="Members or payments still use this method, so it cannot be removed",
    )
    return {"ok": True}


@router.post("/payments")
def record_payment(body: PaymentIn, user: dict = Depends(manager_only)):
    g = user["gym_id"]
    gym_row("MEMBER", "Member_ID", body.member_id, g, "Member")
    if body.amount <= 0:
        fail("Amount must be greater than zero")
    discount = query("SELECT Discount_ID,Discount_Percent FROM MEMBER_DISCOUNT WHERE Member_ID=%s AND Status='Available' ORDER BY Created_At LIMIT 1", (body.member_id,))
    charged_amount = round(body.amount * (1 - float(discount[0]["Discount_Percent"]) / 100), 2) if discount else body.amount
    new_id = run(
        """INSERT INTO PAYMENT (Amount, Payment_Date, Member_ID, Gym_ID, Payment_Method_ID)
           VALUES (%s, %s, %s, %s, %s)""",
        (charged_amount, body.payment_date or date.today(), body.member_id, g, body.payment_method_id),
        msg="Could not save: this gym does not accept that payment method",
    )
    if discount:
        execute("UPDATE MEMBER_DISCOUNT SET Status='Applied',Applied_Payment_ID=%s WHERE Discount_ID=%s", (new_id, discount[0]["Discount_ID"]))
    execute(
        """UPDATE MEMBER m JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID=m.Membership_Plan_ID
           SET m.Membership_End_Date = DATE_ADD(
             CASE WHEN COALESCE(m.Membership_End_Date, DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH)) >= CURDATE()
                  THEN COALESCE(m.Membership_End_Date, DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH))
                  ELSE CURDATE() END, INTERVAL mp.Duration_Months MONTH)
           WHERE m.Member_ID=%s""", (body.member_id,)
    )
    return {"payment_id": new_id, "discount_percent": float(discount[0]["Discount_Percent"]) if discount else 0, "charged_amount": charged_amount}


# ---------------------------------------------------------------- rooms & equipment (Q2, Q3, Q4)


class RoomIn(BaseModel):
    room_name: str
    capacity: int


class EquipmentIn(BaseModel):
    equipment_name: str
    category: str
    maintenance_status: str
    room_id: int


@router.get("/rooms")  # Q2 + Q3
def list_rooms(user: dict = Depends(manager_only)):
    g = user["gym_id"]
    rooms = query("SELECT Room_ID, Room_Name, Capacity FROM ROOM WHERE Gym_ID = %s ORDER BY Room_Name", (g,))
    equipment = query(
        """SELECT e.Equipment_ID, e.Equipment_Name, e.Category, e.Maintenance_Status, e.Room_ID
           FROM EQUIPMENT e JOIN ROOM r ON e.Room_ID = r.Room_ID WHERE r.Gym_ID = %s
           ORDER BY e.Equipment_Name""",
        (g,),
    )
    for room in rooms:
        room["equipment"] = [e for e in equipment if e["Room_ID"] == room["Room_ID"]]
    return rooms


@router.post("/rooms")
def add_room(body: RoomIn, user: dict = Depends(manager_only)):
    if body.capacity < 1:
        fail("Capacity must be at least 1")
    new_id = run(
        "INSERT INTO ROOM (Room_Name, Capacity, Gym_ID) VALUES (%s, %s, %s)",
        (body.room_name.strip(), body.capacity, user["gym_id"]),
    )
    return {"id": new_id}


@router.put("/rooms/{room_id}")
def edit_room(room_id: int, body: RoomIn, user: dict = Depends(manager_only)):
    gym_row("ROOM", "Room_ID", room_id, user["gym_id"], "Room")
    if body.capacity < 1:
        fail("Capacity must be at least 1")
    run("UPDATE ROOM SET Room_Name = %s, Capacity = %s WHERE Room_ID = %s",
        (body.room_name.strip(), body.capacity, room_id))
    return {"ok": True}


@router.delete("/rooms/{room_id}")
def delete_room(room_id: int, user: dict = Depends(manager_only)):
    gym_row("ROOM", "Room_ID", room_id, user["gym_id"], "Room")
    run(
        "DELETE FROM ROOM WHERE Room_ID = %s",
        (room_id,),
        msg="This room has recorded visits, so it cannot be deleted",
    )
    return {"ok": True}


@router.get("/equipment")  # Q4 when status = Under Repair
def list_equipment(status: Optional[str] = None, user: dict = Depends(manager_only)):
    sql = """SELECT e.Equipment_ID, e.Equipment_Name, e.Category, e.Maintenance_Status,
                    e.Room_ID, r.Room_Name
             FROM EQUIPMENT e JOIN ROOM r ON e.Room_ID = r.Room_ID WHERE r.Gym_ID = %s"""
    params = [user["gym_id"]]
    if status:
        sql += " AND e.Maintenance_Status = %s"
        params.append(status)
    return query(sql + " ORDER BY r.Room_Name, e.Equipment_Name", tuple(params))


@router.post("/equipment")
def add_equipment(body: EquipmentIn, user: dict = Depends(manager_only)):
    gym_row("ROOM", "Room_ID", body.room_id, user["gym_id"], "Room")
    new_id = run(
        "INSERT INTO EQUIPMENT (Equipment_Name, Category, Maintenance_Status, Room_ID) VALUES (%s, %s, %s, %s)",
        (body.equipment_name.strip(), body.category.strip(), body.maintenance_status.strip(), body.room_id),
    )
    return {"id": new_id}


@router.put("/equipment/{equipment_id}")
def edit_equipment(equipment_id: int, body: EquipmentIn, user: dict = Depends(manager_only)):
    g = user["gym_id"]
    gym_row("ROOM", "Room_ID", body.room_id, g, "Room")
    owned = query(
        """SELECT 1 FROM EQUIPMENT e JOIN ROOM r ON e.Room_ID = r.Room_ID
           WHERE e.Equipment_ID = %s AND r.Gym_ID = %s""",
        (equipment_id, g),
    )
    if not owned:
        fail("Equipment not found in your gym", 404)
    run(
        """UPDATE EQUIPMENT SET Equipment_Name = %s, Category = %s, Maintenance_Status = %s, Room_ID = %s
           WHERE Equipment_ID = %s""",
        (body.equipment_name.strip(), body.category.strip(), body.maintenance_status.strip(),
         body.room_id, equipment_id),
    )
    return {"ok": True}


@router.delete("/equipment/{equipment_id}")
def delete_equipment(equipment_id: int, user: dict = Depends(manager_only)):
    owned = query(
        """SELECT 1 FROM EQUIPMENT e JOIN ROOM r ON e.Room_ID = r.Room_ID
           WHERE e.Equipment_ID = %s AND r.Gym_ID = %s""",
        (equipment_id, user["gym_id"]),
    )
    if not owned:
        fail("Equipment not found in your gym", 404)
    run("DELETE FROM EQUIPMENT WHERE Equipment_ID = %s", (equipment_id,))
    return {"ok": True}


# ---------------------------------------------------------------- room usage (Q13, Q14, Q16)


@router.get("/room-usage")
def room_usage(user: dict = Depends(manager_only)):
    g = user["gym_id"]
    return {
        "log": query(
            """SELECT rm.Access_ID, rm.Access_DateTime, r.Room_Name,
                      CONCAT(m.First_Name, ' ', m.Last_Name) AS Member_Name
               FROM ROOM_MEMBER rm
               JOIN ROOM r ON rm.Room_ID = r.Room_ID
               JOIN MEMBER m ON rm.Member_ID = m.Member_ID
               WHERE r.Gym_ID = %s ORDER BY rm.Access_DateTime DESC LIMIT 50""",
            (g,),
        ),
        # Q16 (division): members who used every room of this gym
        "used_every_room": query(
            """SELECT m.Member_ID, m.First_Name, m.Last_Name
               FROM ROOM_MEMBER rm
               JOIN ROOM r ON rm.Room_ID = r.Room_ID
               JOIN MEMBER m ON rm.Member_ID = m.Member_ID
               WHERE r.Gym_ID = %s
               GROUP BY m.Member_ID, m.First_Name, m.Last_Name
               HAVING COUNT(DISTINCT rm.Room_ID) = (SELECT COUNT(*) FROM ROOM WHERE Gym_ID = %s)""",
            (g, g),
        ),
    }


@router.get("/room-usage/compare")  # Q13 (either room) and Q14 (both rooms)
def compare_rooms(room_a: int, room_b: int, user: dict = Depends(manager_only)):
    g = user["gym_id"]
    gym_row("ROOM", "Room_ID", room_a, g, "Room A")
    gym_row("ROOM", "Room_ID", room_b, g, "Room B")
    base = """SELECT m.Member_ID, m.First_Name, m.Last_Name
              FROM ROOM_MEMBER rm JOIN MEMBER m ON rm.Member_ID = m.Member_ID
              WHERE rm.Room_ID IN (%s, %s)
              GROUP BY m.Member_ID, m.First_Name, m.Last_Name"""
    either = query(base, (room_a, room_b))
    both = query(base + " HAVING COUNT(DISTINCT rm.Room_ID) = 2", (room_a, room_b)) if room_a != room_b else either
    return {"either": either, "both": both}
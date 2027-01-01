import pymysql
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import require_role
from db import execute, query
from routes_features import access_check, close_stale_visits

router = APIRouter(prefix="/api/member", tags=["member"])
member_only = require_role("member")


@router.get("/overview")
def overview(user: dict = Depends(member_only)):
    mid = user["member_id"]
    rows = query(
        """SELECT m.Member_ID, m.First_Name, m.Last_Name, m.Email, m.Phone_Number, m.Membership_Start_Date,
                  g.Name AS Gym_Name, g.Location AS Gym_Location,
                  mp.Plan_Name AS Membership_Plan, mp.Duration_Months, mp.Price AS Membership_Price,
                  COALESCE(m.Membership_End_Date, DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH)) AS Membership_End_Date,
                  m.Gender, m.QR_Token,
                  tp.Plan_Name AS Training_Plan, tp.Price AS Training_Price, tp.Description AS Training_Description,
                  pm.Method_Name AS Payment_Method,
                  (SELECT COALESCE(SUM(p.Amount), 0) FROM PAYMENT p WHERE p.Member_ID = m.Member_ID) AS Total_Paid
           FROM MEMBER m
           JOIN GYM g ON m.Gym_ID = g.Gym_ID
           JOIN MEMBERSHIP_PLAN mp ON m.Membership_Plan_ID = mp.Membership_Plan_ID
           LEFT JOIN TRAINING_PLAN tp ON m.Training_Plan_ID = tp.Training_Plan_ID
           JOIN PAYMENT_METHOD pm ON m.Payment_Method_ID = pm.Payment_Method_ID
           WHERE m.Member_ID = %s""",
        (mid,),
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Member not found")
    trainers = query(
        """SELECT tm.Assignment_ID, CONCAT(t.First_Name, ' ', t.Last_Name) AS Trainer_Name,
                  t.Specialization, tm.Start_Date, tm.End_Date
           FROM TRAINER_MEMBER tm JOIN TRAINER t ON tm.Trainer_ID = t.Trainer_ID
           WHERE tm.Member_ID = %s ORDER BY (tm.End_Date IS NULL) DESC, tm.Start_Date DESC""",
        (mid,),
    )  # Q6 (current) + Q7 (history), for this member
    return {
        "member": rows[0],
        "current_trainers": [t for t in trainers if t["End_Date"] is None],
        "trainer_history": [t for t in trainers if t["End_Date"] is not None],
    }


@router.get("/payments")  # Q9, for this member only
def my_payments(user: dict = Depends(member_only)):
    return query(
        """SELECT p.Payment_ID, p.Amount, p.Payment_Date, pm.Method_Name
           FROM PAYMENT p JOIN PAYMENT_METHOD pm ON p.Payment_Method_ID = pm.Payment_Method_ID
           WHERE p.Member_ID = %s ORDER BY p.Payment_Date DESC, p.Payment_ID DESC""",
        (user["member_id"],),
    )


@router.get("/rooms")
def my_rooms(user: dict = Depends(member_only)):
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


class CheckIn(BaseModel):
    room_id: int


@router.post("/check-in")
def check_in(body: CheckIn, user: dict = Depends(member_only)):
    room = query("SELECT 1 FROM ROOM WHERE Room_ID = %s AND Gym_ID = %s", (body.room_id, user["gym_id"]))
    if not room:
        raise HTTPException(status_code=404, detail="Room not found in your gym")
    close_stale_visits()
    member_row = query("SELECT Gender, Membership_End_Date FROM MEMBER WHERE Member_ID=%s", (user["member_id"],))[0]
    if member_row["Membership_End_Date"] and member_row["Membership_End_Date"] < date.today():
        raise HTTPException(status_code=403, detail="Your membership has expired. Please renew it before checking in.")
    access_check(user["member_id"], user["gym_id"], member_row["Gender"])
    active_visit = query(
        "SELECT Access_ID FROM ROOM_MEMBER WHERE Member_ID = %s AND Exit_DateTime IS NULL LIMIT 1",
        (user["member_id"],),
    )
    if active_visit:
        raise HTTPException(status_code=409, detail="You are already checked in. Check out before entering another room.")
    rewarded_today = query("SELECT Reward_ID FROM MEMBER_REWARD WHERE Member_ID=%s AND Reason='Gym visit' AND DATE(Created_At)=CURDATE() LIMIT 1", (user["member_id"],))
    try:
        execute(
            "INSERT INTO ROOM_MEMBER (Room_ID, Member_ID, Access_DateTime) VALUES (%s, %s, NOW())",
            (body.room_id, user["member_id"]),
        )
    except pymysql.MySQLError as exc:
        message = str(exc)
        if "capacity" in message.lower():
            raise HTTPException(status_code=409, detail="This room is currently full. Please choose another room.")
        if "same gym" in message.lower():
            raise HTTPException(status_code=403, detail="You can only check in to a room in your gym.")
        raise HTTPException(status_code=400, detail="Check-in could not be completed. Please try again.")
    if not rewarded_today:
        execute("INSERT INTO MEMBER_REWARD (Member_ID,Points,Reason) VALUES (%s,10,'Gym visit')", (user["member_id"],))
    return {"ok": True, "points_awarded": 0 if rewarded_today else 10}


@router.post("/check-out")
def check_out(user: dict = Depends(member_only)):
    active = query(
        "SELECT Access_ID FROM ROOM_MEMBER WHERE Member_ID = %s AND Exit_DateTime IS NULL ORDER BY Access_DateTime DESC LIMIT 1",
        (user["member_id"],),
    )
    if not active:
        raise HTTPException(status_code=404, detail="You do not have an active room check-in.")
    execute("UPDATE ROOM_MEMBER SET Exit_DateTime = NOW() WHERE Access_ID = %s", (active[0]["Access_ID"],))
    return {"ok": True}


@router.get("/visits")
def my_visits(user: dict = Depends(member_only)):
    return query(
        """SELECT rm.Access_ID, rm.Access_DateTime, rm.Exit_DateTime, r.Room_Name
           FROM ROOM_MEMBER rm JOIN ROOM r ON rm.Room_ID = r.Room_ID
           WHERE rm.Member_ID = %s ORDER BY rm.Access_DateTime DESC LIMIT 30""",
        (user["member_id"],),
    )
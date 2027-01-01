from datetime import date, datetime, timedelta
import pymysql
import base64
from io import BytesIO
import qrcode
from qrcode.image.svg import SvgPathImage
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from auth import require_role
from db import execute, query

router = APIRouter(prefix="/api", tags=["IronPulse features"])
manager_only = require_role("manager")
member_only = require_role("member")
trainer_only = require_role("trainer")


GROUP_CLASS_SEATS = 10


def close_stale_visits():
    """People who forget to check out would stay 'inside' (and block their next check-in) forever.
    Visits still open after 12 hours are closed automatically, 3 hours after they started."""
    execute(
        """UPDATE ROOM_MEMBER SET Exit_DateTime = DATE_ADD(Access_DateTime, INTERVAL 3 HOUR)
           WHERE Exit_DateTime IS NULL AND Access_DateTime < DATE_SUB(NOW(), INTERVAL 12 HOUR)"""
    )


def access_check(member_id: int, gym_id: int, gender: Optional[str], at: Optional[datetime] = None):
    now = at or datetime.now()
    day_name = now.strftime("%A")
    slots = query(
        """SELECT Access_Group, Start_Time, End_Time FROM GYM_ACCESS_SLOT
           WHERE Gym_ID=%s AND Day_Of_Week=%s AND Is_Active=1
           AND Start_Time <= %s AND End_Time > %s""",
        (gym_id, day_name, now.strftime("%H:%M:%S"), now.strftime("%H:%M:%S")),
    )
    if not slots:
        raise HTTPException(status_code=403, detail="The gym has no active access session at this time.")
    allowed = {s["Access_Group"] for s in slots}
    if "Mixed" in allowed or (gender and gender in allowed):
        return
    if gender not in ("Female", "Male"):
        raise HTTPException(status_code=403, detail="Your profile needs a gender selection to verify access to this session. Please contact the gym manager.")
    raise HTTPException(status_code=403, detail=f"This is not a {gender.lower()} access session. Please check the gym schedule.")


@router.get("/manager/insights")
def manager_insights(user: dict = Depends(manager_only)):
    g = user["gym_id"]
    close_stale_visits()
    occupancy = query(
        """SELECT r.Room_ID, r.Room_Name, r.Capacity,
                  SUM(CASE WHEN rm.Access_ID IS NOT NULL AND rm.Exit_DateTime IS NULL THEN 1 ELSE 0 END) AS Inside
           FROM ROOM r LEFT JOIN ROOM_MEMBER rm ON rm.Room_ID=r.Room_ID
           WHERE r.Gym_ID=%s GROUP BY r.Room_ID,r.Room_Name,r.Capacity ORDER BY r.Room_Name""", (g,))
    active_inside = sum(int(r["Inside"] or 0) for r in occupancy)
    capacity = sum(int(r["Capacity"]) for r in occupancy)
    inactive = query(
        """SELECT m.Member_ID,m.First_Name,m.Last_Name,m.Email,m.Phone_Number,
                  MAX(rm.Access_DateTime) AS Last_Visit
           FROM MEMBER m LEFT JOIN ROOM_MEMBER rm ON rm.Member_ID=m.Member_ID
           WHERE m.Gym_ID=%s AND m.Membership_Start_Date <= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
           GROUP BY m.Member_ID,m.First_Name,m.Last_Name,m.Email,m.Phone_Number
           HAVING Last_Visit IS NULL OR Last_Visit <= DATE_SUB(NOW(), INTERVAL 14 DAY)
           ORDER BY Last_Visit ASC LIMIT 30""", (g,))
    due = query(
        """SELECT m.Member_ID,m.First_Name,m.Last_Name,m.Email,m.Phone_Number,
                  COALESCE(m.Membership_End_Date,DATE_ADD(m.Membership_Start_Date,INTERVAL mp.Duration_Months MONTH)) AS Due_Date,
                  DATEDIFF(COALESCE(m.Membership_End_Date,DATE_ADD(m.Membership_Start_Date,INTERVAL mp.Duration_Months MONTH)),CURDATE()) AS Days_Left
           FROM MEMBER m JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID=m.Membership_Plan_ID
           WHERE m.Gym_ID=%s AND COALESCE(m.Membership_End_Date,DATE_ADD(m.Membership_Start_Date,INTERVAL mp.Duration_Months MONTH)) <= DATE_ADD(CURDATE(),INTERVAL 7 DAY)
           ORDER BY Due_Date LIMIT 30""", (g,))
    hourly = query(
        """SELECT h.Hour, COUNT(rm.Access_ID) AS Visits FROM (
             SELECT 7 AS Hour UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10
             UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14 UNION ALL SELECT 15
             UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19 UNION ALL SELECT 20 UNION ALL SELECT 21
           ) h LEFT JOIN ROOM_MEMBER rm ON HOUR(rm.Access_DateTime)=h.Hour
             AND rm.Access_DateTime >= DATE_SUB(NOW(),INTERVAL 30 DAY)
             AND EXISTS (SELECT 1 FROM MEMBER m WHERE m.Member_ID=rm.Member_ID AND m.Gym_ID=%s)
           GROUP BY h.Hour ORDER BY h.Hour""", (g,))
    access_slots = query(
        """SELECT Slot_ID,Day_Of_Week,Access_Group,TIME_FORMAT(Start_Time,'%%H:%%i') AS Start_Time,
                  TIME_FORMAT(End_Time,'%%H:%%i') AS End_Time,Is_Active
           FROM GYM_ACCESS_SLOT WHERE Gym_ID=%s
           ORDER BY FIELD(Day_Of_Week,'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'),Start_Time""", (g,))
    staff = query(
        """SELECT s.Shift_ID,s.Day_Of_Week,TIME_FORMAT(s.Start_Time,'%%H:%%i') AS Start_Time,
                  TIME_FORMAT(s.End_Time,'%%H:%%i') AS End_Time,
                  COUNT(DISTINCT t.Trainer_ID) AS Trainers
           FROM SHIFT s LEFT JOIN TRAINER_SHIFT ts ON ts.Shift_ID=s.Shift_ID
           LEFT JOIN TRAINER t ON t.Trainer_ID=ts.Trainer_ID AND t.Gym_ID=%s
           GROUP BY s.Shift_ID,s.Day_Of_Week,s.Start_Time,s.End_Time
           ORDER BY FIELD(s.Day_Of_Week,'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'),s.Start_Time""", (g,))
    # Only hours inside an active access session count (the gym is closed otherwise, so 0 visits means nothing).
    open_hours = set()
    for sl in access_slots:
        if sl["Is_Active"]:
            for h in range(int(sl["Start_Time"][:2]), int(sl["End_Time"][:2]) + (1 if sl["End_Time"][3:] != "00" else 0)):
                open_hours.add(h)
    candidates = [x for x in hourly if int(x["Hour"]) in open_hours]
    best = min(candidates, key=lambda x: int(x["Visits"])) if candidates and sum(int(x["Visits"]) for x in hourly) > 0 else None
    plans = query(
        """SELECT mp.Plan_Name,COUNT(m.Member_ID) AS Members FROM MEMBERSHIP_PLAN mp
           LEFT JOIN MEMBER m ON m.Membership_Plan_ID=mp.Membership_Plan_ID
           WHERE mp.Gym_ID=%s GROUP BY mp.Membership_Plan_ID,mp.Plan_Name ORDER BY Members DESC""", (g,))
    return {"occupancy": occupancy, "inside": active_inside, "capacity": capacity,
            "occupancy_percent": round(active_inside / capacity * 100) if capacity else 0,
            "inactive_members": inactive, "due_members": due, "hourly_visits": hourly,
            "best_hour": best, "access_slots": access_slots, "staffing": staff, "plans": plans}


class SlotIn(BaseModel):
    day_of_week: str
    access_group: str
    start_time: str
    end_time: str
    is_active: bool = True


@router.post("/manager/access-slots")
def create_access_slot(body: SlotIn, user: dict = Depends(manager_only)):
    if body.day_of_week not in ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"] or body.access_group not in ["Female","Male","Mixed"]:
        raise HTTPException(400, "Choose a valid day and access group.")
    if body.start_time >= body.end_time:
        raise HTTPException(400, "End time must be later than start time.")
    conflict=query("""SELECT Slot_ID FROM GYM_ACCESS_SLOT WHERE Gym_ID=%s AND Day_Of_Week=%s
        AND Start_Time < %s AND End_Time > %s""",(user["gym_id"],body.day_of_week,body.end_time,body.start_time))
    if conflict: raise HTTPException(409,"This time overlaps another access session. Adjust the schedule first.")
    return {"slot_id": execute("""INSERT INTO GYM_ACCESS_SLOT (Gym_ID,Day_Of_Week,Access_Group,Start_Time,End_Time,Is_Active)
        VALUES (%s,%s,%s,%s,%s,%s)""", (user["gym_id"],body.day_of_week,body.access_group,body.start_time,body.end_time,body.is_active))}


@router.put("/manager/access-slots/{slot_id}")
def update_access_slot(slot_id: int, body: SlotIn, user: dict = Depends(manager_only)):
    rows = query("SELECT Slot_ID FROM GYM_ACCESS_SLOT WHERE Slot_ID=%s AND Gym_ID=%s",(slot_id,user["gym_id"]))
    if not rows: raise HTTPException(404,"Access slot not found.")
    if body.day_of_week not in ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"] or body.access_group not in ["Female","Male","Mixed"]:
        raise HTTPException(400,"Choose a valid day and access group.")
    if body.start_time >= body.end_time: raise HTTPException(400,"End time must be later than start time.")
    conflict=query("""SELECT Slot_ID FROM GYM_ACCESS_SLOT WHERE Gym_ID=%s AND Day_Of_Week=%s AND Slot_ID<>%s
        AND Start_Time < %s AND End_Time > %s""",(user["gym_id"],body.day_of_week,slot_id,body.end_time,body.start_time))
    if conflict: raise HTTPException(409,"This time overlaps another access session. Adjust the schedule first.")
    execute("""UPDATE GYM_ACCESS_SLOT SET Day_Of_Week=%s,Access_Group=%s,Start_Time=%s,End_Time=%s,Is_Active=%s
        WHERE Slot_ID=%s AND Gym_ID=%s""",(body.day_of_week,body.access_group,body.start_time,body.end_time,body.is_active,slot_id,user["gym_id"]))
    return {"ok": True}


@router.delete("/manager/access-slots/{slot_id}")
def delete_access_slot(slot_id: int, user: dict = Depends(manager_only)):
    execute("DELETE FROM GYM_ACCESS_SLOT WHERE Slot_ID=%s AND Gym_ID=%s",(slot_id,user["gym_id"]))
    return {"ok": True}


class GenderIn(BaseModel):
    gender: str


@router.put("/member/profile/gender")
def set_gender(body: GenderIn, user: dict = Depends(member_only)):
    if body.gender not in ["Female","Male","Other"]: raise HTTPException(400,"Choose Female, Male, or Other.")
    execute("UPDATE MEMBER SET Gender=%s WHERE Member_ID=%s",(body.gender,user["member_id"]))
    return {"ok": True}


@router.get("/member/experience")
def member_experience(user: dict = Depends(member_only)):
    mid=user["member_id"]
    visits=query("SELECT DATE(Access_DateTime) AS Visit_Day FROM ROOM_MEMBER WHERE Member_ID=%s GROUP BY DATE(Access_DateTime) ORDER BY Visit_Day DESC LIMIT 90",(mid,))
    days={str(v["Visit_Day"]) for v in visits}
    streak=0; cursor=date.today()
    if str(cursor) not in days: cursor-=timedelta(days=1)
    while str(cursor) in days:
        streak+=1; cursor-=timedelta(days=1)
    goal=query("SELECT Weekly_Visit_Target FROM MEMBER_GOAL WHERE Member_ID=%s",(mid,))
    target=int(goal[0]["Weekly_Visit_Target"]) if goal else 3
    weekly=query("SELECT COUNT(DISTINCT DATE(Access_DateTime)) AS n FROM ROOM_MEMBER WHERE Member_ID=%s AND Access_DateTime >= DATE_SUB(CURDATE(),INTERVAL 6 DAY)",(mid,))[0]["n"]
    points=query("SELECT COALESCE(SUM(Points),0) AS n FROM MEMBER_REWARD WHERE Member_ID=%s",(mid,))[0]["n"]
    total_visits=query("SELECT COUNT(DISTINCT DATE(Access_DateTime)) AS n FROM ROOM_MEMBER WHERE Member_ID=%s",(mid,))[0]["n"]
    ranks=query("""SELECT m.Member_ID,CONCAT(m.First_Name,' ',LEFT(m.Last_Name,1),'.') AS Name,
        COALESCE(SUM(r.Points),0) AS Points FROM MEMBER m LEFT JOIN MEMBER_REWARD r ON r.Member_ID=m.Member_ID
        WHERE m.Gym_ID=%s GROUP BY m.Member_ID,m.First_Name,m.Last_Name ORDER BY Points DESC LIMIT 10""",(user["gym_id"],))
    bookings=query("""SELECT b.Booking_ID,b.Booking_Date,TIME_FORMAT(b.Start_Time,'%%H:%%i') AS Start_Time,
        TIME_FORMAT(b.End_Time,'%%H:%%i') AS End_Time,b.Booking_Type,b.Status,
        CONCAT(t.First_Name,' ',t.Last_Name) AS Trainer_Name FROM TRAINING_BOOKING b
        LEFT JOIN TRAINER t ON t.Trainer_ID=b.Trainer_ID WHERE b.Member_ID=%s AND b.Booking_Date>=CURDATE()
        AND b.Status IN ('Booked','Waitlisted') ORDER BY b.Booking_Date,b.Start_Time LIMIT 10""",(mid,))
    card=query("""SELECT m.QR_Token,m.Gender,m.Membership_End_Date,mp.Plan_Name AS Membership_Plan
        FROM MEMBER m JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID=m.Membership_Plan_ID WHERE m.Member_ID=%s""",(mid,))[0]
    discounts=query("SELECT Discount_ID,Discount_Percent FROM MEMBER_DISCOUNT WHERE Member_ID=%s AND Status='Available' ORDER BY Created_At LIMIT 1",(mid,))
    access_slots=query("""SELECT Day_Of_Week,Access_Group,TIME_FORMAT(Start_Time,'%%H:%%i') AS Start_Time,
        TIME_FORMAT(End_Time,'%%H:%%i') AS End_Time FROM GYM_ACCESS_SLOT WHERE Gym_ID=%s AND Is_Active=1
        ORDER BY FIELD(Day_Of_Week,'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'),Start_Time""",(user["gym_id"],))
    qr = qrcode.make(card["QR_Token"], image_factory=SvgPathImage, box_size=6, border=2)
    qr_buffer = BytesIO(); qr.save(qr_buffer)
    card["QR_SVG"] = "data:image/svg+xml;base64," + base64.b64encode(qr_buffer.getvalue()).decode("ascii")
    trainers=query("""SELECT DISTINCT t.Trainer_ID,CONCAT(t.First_Name,' ',t.Last_Name) AS Trainer_Name,t.Specialization,
        (SELECT ROUND(AVG(r.Rating),1) FROM TRAINER_RATING r WHERE r.Trainer_ID=t.Trainer_ID) AS Average_Rating
        FROM TRAINER_MEMBER tm JOIN TRAINER t ON t.Trainer_ID=tm.Trainer_ID
        WHERE tm.Member_ID=%s AND tm.End_Date IS NULL""",(mid,))
    return {"streak":streak,"weekly_visits":int(weekly or 0),"weekly_target":target,"points":int(points or 0),"total_visits":int(total_visits or 0),
        "leaderboard":ranks,"bookings":bookings,"card":card,"trainers":trainers,
        "available_discount":discounts[0] if discounts else None,"can_redeem":int(points or 0)>=500 and not discounts,
        "access_slots":access_slots}


class GoalIn(BaseModel):
    weekly_visit_target: int = Field(ge=1,le=14)


@router.put("/member/goal")
def set_goal(body: GoalIn,user:dict=Depends(member_only)):
    execute("INSERT INTO MEMBER_GOAL (Member_ID,Weekly_Visit_Target) VALUES (%s,%s) ON DUPLICATE KEY UPDATE Weekly_Visit_Target=VALUES(Weekly_Visit_Target)",(user["member_id"],body.weekly_visit_target))
    return {"ok":True}


class BookingIn(BaseModel):
    booking_date: date
    start_time: str
    end_time: str
    trainer_id: Optional[int] = None
    booking_type: str = "Personal Training"


@router.post("/member/bookings")
def create_booking(body: BookingIn,user:dict=Depends(member_only)):
    booking_start_dt=datetime.combine(body.booking_date,datetime.strptime(body.start_time,"%H:%M").time())
    if booking_start_dt < datetime.now() or body.start_time >= body.end_time: raise HTTPException(400,"Choose a valid future date and time.")
    if body.booking_type not in ["Personal Training","Group Class"]: raise HTTPException(400,"Invalid booking type.")
    member_profile=query("SELECT Gender,Gym_ID,Membership_End_Date FROM MEMBER WHERE Member_ID=%s",(user["member_id"],))[0]
    if member_profile["Membership_End_Date"] and member_profile["Membership_End_Date"] < body.booking_date:
        raise HTTPException(403,"Your membership will not be active on the selected booking date.")
    access_check(user["member_id"],member_profile["Gym_ID"],member_profile["Gender"],datetime.combine(body.booking_date,datetime.strptime(body.start_time,"%H:%M").time()))
    if body.trainer_id is not None:
        trainer=query("SELECT Trainer_ID FROM TRAINER WHERE Trainer_ID=%s AND Gym_ID=%s",(body.trainer_id,member_profile["Gym_ID"]))
        if not trainer: raise HTTPException(404,"That trainer is not part of your gym.")
        trainer_overlap=query("""SELECT Booking_ID FROM TRAINING_BOOKING WHERE Trainer_ID=%s AND Booking_Date=%s
            AND Status='Booked' AND Start_Time < %s AND End_Time > %s""",(body.trainer_id,body.booking_date,body.end_time,body.start_time))
        if trainer_overlap: raise HTTPException(409,"That trainer already has a session during this time.")
    # Prevent overlapping bookings for this member.
    overlap=query("""SELECT Booking_ID FROM TRAINING_BOOKING WHERE Member_ID=%s AND Booking_Date=%s
        AND Status IN ('Booked','Waitlisted') AND Start_Time < %s AND End_Time > %s""",(user["member_id"],body.booking_date,body.end_time,body.start_time))
    if overlap: raise HTTPException(409,"You already have a booking during that time.")
    status="Booked"
    if body.booking_type == "Group Class":
        seats=query("""SELECT COUNT(*) AS n FROM TRAINING_BOOKING b JOIN MEMBER m ON m.Member_ID=b.Member_ID
            WHERE m.Gym_ID=%s AND b.Booking_Date=%s AND b.Start_Time=%s AND b.End_Time=%s
            AND b.Booking_Type='Group Class' AND b.Status='Booked'""",(user["gym_id"],body.booking_date,body.start_time,body.end_time))[0]["n"]
        if int(seats) >= GROUP_CLASS_SEATS: status="Waitlisted"
    return {"booking_id":execute("""INSERT INTO TRAINING_BOOKING (Member_ID,Trainer_ID,Booking_Date,Start_Time,End_Time,Booking_Type,Status)
        VALUES (%s,%s,%s,%s,%s,%s,%s)""",(user["member_id"],body.trainer_id,body.booking_date,body.start_time,body.end_time,body.booking_type,status))}


class RatingIn(BaseModel):
    trainer_id: int
    rating: int = Field(ge=1,le=5)
    feedback: Optional[str] = None


@router.post("/member/rate-trainer")
def rate_trainer(body:RatingIn,user:dict=Depends(member_only)):
    assigned=query("SELECT 1 FROM TRAINER_MEMBER WHERE Member_ID=%s AND Trainer_ID=%s",(user["member_id"],body.trainer_id))
    if not assigned: raise HTTPException(403,"You can only rate a trainer assigned to you.")
    execute("""INSERT INTO TRAINER_RATING (Member_ID,Trainer_ID,Rating,Feedback) VALUES (%s,%s,%s,%s)
        ON DUPLICATE KEY UPDATE Rating=VALUES(Rating),Feedback=VALUES(Feedback),Created_At=CURRENT_TIMESTAMP""",(user["member_id"],body.trainer_id,body.rating,(body.feedback or "")[:500]))
    return {"ok":True}


@router.post("/member/redeem-reward")
def redeem_reward(user:dict=Depends(member_only)):
    mid=user["member_id"]
    points=query("SELECT COALESCE(SUM(Points),0) AS n FROM MEMBER_REWARD WHERE Member_ID=%s",(mid,))[0]["n"]
    total_visits=query("SELECT COUNT(DISTINCT DATE(Access_DateTime)) AS n FROM ROOM_MEMBER WHERE Member_ID=%s",(mid,))[0]["n"]
    existing=query("SELECT Discount_ID FROM MEMBER_DISCOUNT WHERE Member_ID=%s AND Status='Available' LIMIT 1",(mid,))
    if int(points or 0)<500: raise HTTPException(400,"You need 500 points to unlock this reward.")
    if existing: raise HTTPException(409,"You already have an unused membership discount.")
    execute("INSERT INTO MEMBER_DISCOUNT (Member_ID,Discount_Percent) VALUES (%s,10)",(mid,))
    execute("INSERT INTO MEMBER_REWARD (Member_ID,Points,Reason) VALUES (%s,-500,'Redeemed 10% membership discount')",(mid,))
    return {"ok":True,"discount_percent":10}


@router.delete("/member/bookings/{booking_id}")
def cancel_booking(booking_id:int,user:dict=Depends(member_only)):
    rows=query("SELECT Booking_ID,Booking_Date,Start_Time,End_Time,Booking_Type,Status FROM TRAINING_BOOKING WHERE Booking_ID=%s AND Member_ID=%s",(booking_id,user["member_id"]))
    if not rows: raise HTTPException(404,"Booking not found.")
    b=rows[0]
    if b["Status"] not in ["Booked","Waitlisted"]: raise HTTPException(409,"This booking can no longer be cancelled.")
    execute("UPDATE TRAINING_BOOKING SET Status='Cancelled' WHERE Booking_ID=%s",(booking_id,))
    if b["Booking_Type"]=="Group Class" and b["Status"]=="Booked":
        waiting=query("""SELECT b.Booking_ID FROM TRAINING_BOOKING b JOIN MEMBER m ON m.Member_ID=b.Member_ID
            WHERE m.Gym_ID=%s AND b.Booking_Date=%s AND b.Start_Time=%s AND b.End_Time=%s
            AND b.Booking_Type='Group Class' AND b.Status='Waitlisted' ORDER BY b.Created_At LIMIT 1""",(user["gym_id"],b["Booking_Date"],b["Start_Time"],b["End_Time"]))
        if waiting: execute("UPDATE TRAINING_BOOKING SET Status='Booked' WHERE Booking_ID=%s",(waiting[0]["Booking_ID"],))
    return {"ok":True}


class QRCheckIn(BaseModel):
    qr_token: str
    room_id: int


@router.post("/member/qr-check-in")
def qr_check_in(body:QRCheckIn,user:dict=Depends(member_only)):
    rows=query("SELECT Member_ID,Gym_ID,Gender,Membership_End_Date FROM MEMBER WHERE Member_ID=%s AND QR_Token=%s",(user["member_id"],body.qr_token))
    if not rows: raise HTTPException(403,"This membership QR code is invalid.")
    m=rows[0]
    close_stale_visits()
    if m["Membership_End_Date"] and m["Membership_End_Date"] < date.today(): raise HTTPException(403,"Your membership has expired. Please renew it before checking in.")
    access_check(m["Member_ID"],m["Gym_ID"],m["Gender"])
    room=query("SELECT Room_ID FROM ROOM WHERE Room_ID=%s AND Gym_ID=%s",(body.room_id,m["Gym_ID"]))
    if not room: raise HTTPException(404,"Room not found.")
    active=query("SELECT Access_ID FROM ROOM_MEMBER WHERE Member_ID=%s AND Exit_DateTime IS NULL LIMIT 1",(m["Member_ID"],))
    if active: raise HTTPException(409,"You are already checked in.")
    rewarded_today=query("SELECT Reward_ID FROM MEMBER_REWARD WHERE Member_ID=%s AND Reason='Gym visit' AND DATE(Created_At)=CURDATE() LIMIT 1",(m["Member_ID"],))
    try:
        execute("INSERT INTO ROOM_MEMBER (Room_ID,Member_ID,Access_DateTime) VALUES (%s,%s,NOW())",(body.room_id,m["Member_ID"]))
    except pymysql.MySQLError as exc:
        if "capacity" in str(exc).lower(): raise HTTPException(409,"This room is currently full.")
        raise HTTPException(400,"Check-in could not be completed.")
    if not rewarded_today:
        execute("INSERT INTO MEMBER_REWARD (Member_ID,Points,Reason) VALUES (%s,10,'Gym visit')",(m["Member_ID"],))
    return {"ok":True,"points_awarded":0 if rewarded_today else 10}


@router.get("/trainer/performance")
def trainer_performance(user:dict=Depends(trainer_only)):
    tid=user["trainer_id"]
    rating=query("SELECT ROUND(AVG(Rating),1) AS Average_Rating,COUNT(*) AS Rating_Count FROM TRAINER_RATING WHERE Trainer_ID=%s",(tid,))[0]
    sessions=query("SELECT COUNT(*) AS n FROM TRAINING_BOOKING WHERE Trainer_ID=%s AND Status='Completed'",(tid,))[0]["n"]
    upcoming=query("""SELECT b.Booking_ID,b.Booking_Date,TIME_FORMAT(b.Start_Time,'%%H:%%i') AS Start_Time,
        TIME_FORMAT(b.End_Time,'%%H:%%i') AS End_Time,b.Booking_Type,b.Status,
        CONCAT(m.First_Name,' ',m.Last_Name) AS Member_Name,m.Phone_Number
        FROM TRAINING_BOOKING b JOIN MEMBER m ON m.Member_ID=b.Member_ID WHERE b.Trainer_ID=%s
        AND b.Booking_Date>=CURDATE() AND b.Status IN ('Booked','Waitlisted') ORDER BY b.Booking_Date,b.Start_Time LIMIT 20""",(tid,))
    return {"rating":rating,"completed_sessions":sessions,"upcoming":upcoming}


@router.put("/trainer/bookings/{booking_id}/complete")
def complete_booking(booking_id:int,user:dict=Depends(trainer_only)):
    execute("UPDATE TRAINING_BOOKING SET Status='Completed' WHERE Booking_ID=%s AND Trainer_ID=%s AND Status='Booked'",(booking_id,user["trainer_id"]))
    return {"ok":True}


@router.post("/manager/qr-check-in")
def manager_qr_check_in(body: QRCheckIn, user: dict = Depends(manager_only)):
    rows=query("SELECT Member_ID,Gym_ID,Gender,Membership_End_Date FROM MEMBER WHERE QR_Token=%s AND Gym_ID=%s",(body.qr_token,user["gym_id"]))
    if not rows: raise HTTPException(403,"QR code is invalid or belongs to another gym.")
    m=rows[0]
    close_stale_visits()
    if m["Membership_End_Date"] and m["Membership_End_Date"] < date.today(): raise HTTPException(403,"Membership expired.")
    access_check(m["Member_ID"],m["Gym_ID"],m["Gender"])
    room=query("SELECT Room_ID FROM ROOM WHERE Room_ID=%s AND Gym_ID=%s",(body.room_id,user["gym_id"]))
    if not room: raise HTTPException(404,"Room not found.")
    active=query("SELECT Access_ID FROM ROOM_MEMBER WHERE Member_ID=%s AND Exit_DateTime IS NULL LIMIT 1",(m["Member_ID"],))
    if active: raise HTTPException(409,"Member is already checked in.")
    rewarded_today=query("SELECT Reward_ID FROM MEMBER_REWARD WHERE Member_ID=%s AND Reason='Gym visit' AND DATE(Created_At)=CURDATE() LIMIT 1",(m["Member_ID"],))
    try:
        execute("INSERT INTO ROOM_MEMBER (Room_ID,Member_ID,Access_DateTime) VALUES (%s,%s,NOW())",(body.room_id,m["Member_ID"]))
    except pymysql.MySQLError as exc:
        if "capacity" in str(exc).lower(): raise HTTPException(409,"This room is currently full.")
        raise HTTPException(400,"Check-in could not be completed.")
    if not rewarded_today:
        execute("INSERT INTO MEMBER_REWARD (Member_ID,Points,Reason) VALUES (%s,10,'Gym visit')",(m["Member_ID"],))
    return {"ok":True,"member_id":m["Member_ID"],"points_awarded":0 if rewarded_today else 10}



@router.get("/manager/overview")
def manager_overview(user: dict = Depends(manager_only)):
    """Numbers for the top of the manager dashboard."""
    g = user["gym_id"]
    close_stale_visits()
    checkins_today = query(
        """SELECT COUNT(DISTINCT rm.Member_ID) AS n FROM ROOM_MEMBER rm JOIN ROOM r ON r.Room_ID=rm.Room_ID
           WHERE r.Gym_ID=%s AND DATE(rm.Access_DateTime)=CURDATE()""", (g,))[0]["n"]
    trend = query(
        """SELECT DATE(rm.Access_DateTime) AS Day, COUNT(DISTINCT rm.Member_ID) AS Visits
           FROM ROOM_MEMBER rm JOIN ROOM r ON r.Room_ID=rm.Room_ID
           WHERE r.Gym_ID=%s AND rm.Access_DateTime >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
           GROUP BY DATE(rm.Access_DateTime) ORDER BY Day""", (g,))
    status = query(
        """SELECT COALESCE(SUM(CASE WHEN x.e < CURDATE() THEN 1 ELSE 0 END),0) AS expired,
                  COALESCE(SUM(CASE WHEN x.e >= CURDATE() AND x.e <= DATE_ADD(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END),0) AS expiring,
                  COALESCE(SUM(CASE WHEN x.e > DATE_ADD(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END),0) AS active
           FROM (SELECT COALESCE(m.Membership_End_Date, DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH)) AS e
                 FROM MEMBER m JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID=m.Membership_Plan_ID WHERE m.Gym_ID=%s) x""", (g,))[0]
    points = query(
        """SELECT COALESCE(SUM(r.Points),0) AS n FROM MEMBER_REWARD r JOIN MEMBER m ON m.Member_ID=r.Member_ID
           WHERE m.Gym_ID=%s AND r.Points>0""", (g,))[0]["n"]
    leader = query(
        """SELECT CONCAT(m.First_Name,' ',LEFT(m.Last_Name,1),'.') AS Name, COALESCE(SUM(r.Points),0) AS Points
           FROM MEMBER m LEFT JOIN MEMBER_REWARD r ON r.Member_ID=m.Member_ID WHERE m.Gym_ID=%s
           GROUP BY m.Member_ID,m.First_Name,m.Last_Name ORDER BY Points DESC LIMIT 1""", (g,))
    discounts = query(
        """SELECT COALESCE(SUM(CASE WHEN d.Status='Available' THEN 1 ELSE 0 END),0) AS available,
                  COALESCE(SUM(CASE WHEN d.Status='Applied' THEN 1 ELSE 0 END),0) AS applied
           FROM MEMBER_DISCOUNT d JOIN MEMBER m ON m.Member_ID=d.Member_ID WHERE m.Gym_ID=%s""", (g,))[0]
    active_trainers = query(
        """SELECT COUNT(*) AS n FROM TRAINER t JOIN USER_ACCOUNT ua ON ua.Trainer_ID=t.Trainer_ID
           WHERE t.Gym_ID=%s AND ua.Status='active'""", (g,))[0]["n"]
    upcoming = query(
        """SELECT b.Booking_Date, TIME_FORMAT(b.Start_Time,'%%H:%%i') AS Start_Time, TIME_FORMAT(b.End_Time,'%%H:%%i') AS End_Time,
                  b.Booking_Type, COUNT(*) AS Booked
           FROM TRAINING_BOOKING b JOIN MEMBER m ON m.Member_ID=b.Member_ID
           WHERE m.Gym_ID=%s AND b.Status='Booked'
             AND (b.Booking_Date > CURDATE() OR (b.Booking_Date = CURDATE() AND b.End_Time > CURTIME()))
           GROUP BY b.Booking_Date,b.Start_Time,b.End_Time,b.Booking_Type
           ORDER BY b.Booking_Date,b.Start_Time LIMIT 4""", (g,))
    return {
        "checkins_today": int(checkins_today or 0),
        "trend": trend,
        "membership": {k: int(v or 0) for k, v in status.items()},
        "points_awarded": int(points or 0),
        "reward_leader": leader[0] if leader else None,
        "discounts": {k: int(v or 0) for k, v in discounts.items()},
        "active_trainers": int(active_trainers or 0),
        "upcoming": upcoming,
        "class_seats": GROUP_CLASS_SEATS,
    }


@router.get("/manager/member-lookup")
def manager_member_lookup(q: str = "", user: dict = Depends(manager_only)):
    """Front-desk search: find a member by name or email and get the QR token to check them in (no camera needed)."""
    like = f"%{q.strip()}%"
    return query(
        """SELECT Member_ID, First_Name, Last_Name, Email, QR_Token, Membership_End_Date
           FROM MEMBER WHERE Gym_ID=%s AND (CONCAT(First_Name,' ',Last_Name) LIKE %s OR Email LIKE %s)
           ORDER BY First_Name, Last_Name LIMIT 8""", (user["gym_id"], like, like))

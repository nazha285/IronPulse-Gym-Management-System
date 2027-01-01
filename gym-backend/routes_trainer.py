from fastapi import APIRouter, Depends

from auth import require_role
from db import query

router = APIRouter(prefix="/api/trainer", tags=["trainer"])
trainer_only = require_role("trainer")


@router.get("/profile")
def profile(user: dict = Depends(trainer_only)):
    rows = query(
        """SELECT t.Trainer_ID, t.First_Name, t.Last_Name, t.Specialization, t.Phone_Number,
                  g.Name AS Gym_Name, g.Location AS Gym_Location
           FROM TRAINER t JOIN GYM g ON t.Gym_ID = g.Gym_ID WHERE t.Trainer_ID = %s""",
        (user["trainer_id"],),
    )
    return rows[0] if rows else None


@router.get("/schedule")  # Q5, for this trainer only
def schedule(user: dict = Depends(trainer_only)):
    return query(
        """SELECT s.Shift_ID, s.Day_Of_Week,
                  TIME_FORMAT(s.Start_Time, '%%H:%%i') AS Start_Time,
                  TIME_FORMAT(s.End_Time, '%%H:%%i') AS End_Time
           FROM TRAINER_SHIFT ts JOIN SHIFT s ON ts.Shift_ID = s.Shift_ID
           WHERE ts.Trainer_ID = %s
           ORDER BY FIELD(s.Day_Of_Week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday',
                          'Friday', 'Saturday', 'Sunday'), s.Start_Time""",
        (user["trainer_id"],),
    )


@router.get("/members")  # Q6 (current) and Q7 (history), for this trainer only
def my_members(user: dict = Depends(trainer_only)):
    rows = query(
        """SELECT tm.Assignment_ID, tm.Start_Date, tm.End_Date, (tm.End_Date IS NULL) AS Is_Current,
                  m.Member_ID, m.First_Name, m.Last_Name, m.Email, m.Phone_Number,
                  tp.Plan_Name AS Training_Plan
           FROM TRAINER_MEMBER tm
           JOIN MEMBER m ON tm.Member_ID = m.Member_ID
           LEFT JOIN TRAINING_PLAN tp ON m.Training_Plan_ID = tp.Training_Plan_ID
           WHERE tm.Trainer_ID = %s
           ORDER BY (tm.End_Date IS NULL) DESC, tm.Start_Date DESC""",
        (user["trainer_id"],),
    )
    for r in rows:
        r["Is_Current"] = bool(r["Is_Current"])
    return rows
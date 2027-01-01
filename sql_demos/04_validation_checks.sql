-- POST-INSTALLATION VALIDATION CHECKS (run after all database scripts).
USE gym_management_db;

-- A. Expected entity and sample-data counts. MEMBER should be 25; PAYMENT 29.
SELECT 'GYM' AS Entity, COUNT(*) AS Row_Count FROM GYM
UNION ALL SELECT 'ROOM', COUNT(*) FROM ROOM
UNION ALL SELECT 'TRAINER', COUNT(*) FROM TRAINER
UNION ALL SELECT 'MEMBER', COUNT(*) FROM MEMBER
UNION ALL SELECT 'PAYMENT', COUNT(*) FROM PAYMENT
UNION ALL SELECT 'EQUIPMENT', COUNT(*) FROM EQUIPMENT;

-- B. These integrity checks must all return zero.
SELECT 'Member-plan gym mismatch' AS Check_Name, COUNT(*) AS Violations
FROM MEMBER m JOIN MEMBERSHIP_PLAN p ON p.Membership_Plan_ID = m.Membership_Plan_ID
WHERE m.Gym_ID <> p.Gym_ID
UNION ALL
SELECT 'Member-training-plan gym mismatch', COUNT(*)
FROM MEMBER m JOIN TRAINING_PLAN p ON p.Training_Plan_ID = m.Training_Plan_ID
WHERE m.Gym_ID <> p.Gym_ID
UNION ALL
SELECT 'Payment-method not accepted by gym', COUNT(*)
FROM PAYMENT p LEFT JOIN GYM_PAYMENT_METHOD gpm
  ON gpm.Gym_ID = p.Gym_ID AND gpm.Payment_Method_ID = p.Payment_Method_ID
WHERE gpm.Gym_ID IS NULL
UNION ALL
SELECT 'Trainer/member gym mismatch', COUNT(*)
FROM TRAINER_MEMBER tm JOIN TRAINER t ON t.Trainer_ID = tm.Trainer_ID
JOIN MEMBER m ON m.Member_ID = tm.Member_ID
WHERE t.Gym_ID <> m.Gym_ID
UNION ALL
SELECT 'Room/member gym mismatch', COUNT(*)
FROM ROOM_MEMBER rm JOIN ROOM r ON r.Room_ID = rm.Room_ID
JOIN MEMBER m ON m.Member_ID = rm.Member_ID
WHERE r.Gym_ID <> m.Gym_ID;

-- C. Demonstrate that the two views, stored procedure and stored function exist/work.
SELECT COUNT(*) AS Directory_View_Rows FROM vw_member_directory;
SELECT COUNT(*) AS Payment_Summary_View_Rows FROM vw_member_payment_summary;
CALL sp_member_payment_report(1);
SELECT fn_member_total_paid(1) AS Member_1_Total_Paid;

-- D. Review execution plans for the composite indexes.
EXPLAIN SELECT Member_ID, First_Name, Last_Name
FROM MEMBER WHERE Gym_ID = 1 ORDER BY Last_Name, First_Name;
EXPLAIN SELECT Payment_ID, Amount, Payment_Date
FROM PAYMENT WHERE Member_ID = 1 ORDER BY Payment_Date;
EXPLAIN SELECT Access_ID, Access_DateTime
FROM ROOM_MEMBER WHERE Room_ID = 1 ORDER BY Access_DateTime;

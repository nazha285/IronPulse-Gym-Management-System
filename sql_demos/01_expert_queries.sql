-- EXPERT-LEVEL QUERY LAB (MariaDB / MySQL)
USE gym_management_db;

-- 1. INNER JOIN + aggregation: revenue per gym and membership plan.
SELECT g.Name AS Gym, mp.Plan_Name, COUNT(DISTINCT m.Member_ID) AS Subscribers,
       COALESCE(SUM(p.Amount), 0) AS Revenue
FROM GYM g
JOIN MEMBER m ON m.Gym_ID = g.Gym_ID
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m.Membership_Plan_ID
LEFT JOIN PAYMENT p ON p.Member_ID = m.Member_ID AND p.Gym_ID = m.Gym_ID
GROUP BY g.Gym_ID, g.Name, mp.Membership_Plan_ID, mp.Plan_Name
HAVING COUNT(DISTINCT m.Member_ID) >= 1
ORDER BY Revenue DESC;

-- 2. LEFT OUTER JOIN: include trainers who have no assignment history.
SELECT t.Trainer_ID, CONCAT(t.First_Name, ' ', t.Last_Name) AS Trainer,
       COUNT(tm.Assignment_ID) AS Historical_Assignments
FROM TRAINER t LEFT JOIN TRAINER_MEMBER tm ON tm.Trainer_ID = t.Trainer_ID
GROUP BY t.Trainer_ID, t.First_Name, t.Last_Name
ORDER BY Historical_Assignments, Trainer;

-- 3. SELF JOIN: find pairs of members subscribed to the same membership plan at the same gym.
SELECT m1.Gym_ID, m1.Member_ID AS Member_A, m2.Member_ID AS Member_B,
       mp.Plan_Name
FROM MEMBER m1
JOIN MEMBER m2 ON m1.Gym_ID = m2.Gym_ID
              AND m1.Membership_Plan_ID = m2.Membership_Plan_ID
              AND m1.Member_ID < m2.Member_ID
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m1.Membership_Plan_ID
ORDER BY m1.Gym_ID, mp.Plan_Name;

-- 4. GROUP BY + HAVING: members whose cumulative payments exceed their plan price.
SELECT m.Member_ID, m.First_Name, m.Last_Name, mp.Price,
       SUM(p.Amount) AS Total_Paid
FROM MEMBER m
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m.Membership_Plan_ID
JOIN PAYMENT p ON p.Member_ID = m.Member_ID AND p.Gym_ID = m.Gym_ID
GROUP BY m.Member_ID, m.First_Name, m.Last_Name, mp.Price
HAVING SUM(p.Amount) > mp.Price
ORDER BY Total_Paid DESC;

-- 5. UNION (set operation): one combined contact list for trainers and members.
SELECT First_Name, Last_Name, 'Member' AS Person_Type, Email
FROM MEMBER
UNION
SELECT t.First_Name, t.Last_Name, 'Trainer' AS Person_Type, ua.Email
FROM TRAINER t
LEFT JOIN USER_ACCOUNT ua ON ua.Trainer_ID = t.Trainer_ID
ORDER BY Person_Type, Last_Name;

-- 6. Nested subquery + IN: members with at least one payment above the average payment.
SELECT m.Member_ID, m.First_Name, m.Last_Name
FROM MEMBER m
WHERE m.Member_ID IN (
    SELECT p.Member_ID FROM PAYMENT p
    WHERE p.Amount > (SELECT AVG(Amount) FROM PAYMENT)
);

-- 7. Correlated subquery + EXISTS: gyms having members with at least one room visit.
SELECT g.Gym_ID, g.Name
FROM GYM g
WHERE EXISTS (
    SELECT 1 FROM MEMBER m
    WHERE m.Gym_ID = g.Gym_ID
      AND EXISTS (SELECT 1 FROM ROOM_MEMBER rm WHERE rm.Member_ID = m.Member_ID)
);

-- 8. NOT EXISTS: members who have never made a payment.
SELECT m.Member_ID, m.First_Name, m.Last_Name
FROM MEMBER m
WHERE NOT EXISTS (SELECT 1 FROM PAYMENT p WHERE p.Member_ID = m.Member_ID);

-- 9. NOT IN: trainers with no currently active client.
SELECT t.Trainer_ID, t.First_Name, t.Last_Name
FROM TRAINER t
WHERE t.Trainer_ID NOT IN (
    SELECT tm.Trainer_ID FROM TRAINER_MEMBER tm WHERE tm.End_Date IS NULL
);

-- 10. Correlated scalar subquery: payments greater than that member's own average payment.
SELECT p.Payment_ID, p.Member_ID, p.Amount, p.Payment_Date
FROM PAYMENT p
WHERE p.Amount > (
    SELECT AVG(p2.Amount) FROM PAYMENT p2 WHERE p2.Member_ID = p.Member_ID
);

-- 11. FOR ALL / relational division using double NOT EXISTS:
-- members who have visited every room belonging to their gym.
SELECT m.Member_ID, m.First_Name, m.Last_Name
FROM MEMBER m
WHERE NOT EXISTS (
    SELECT 1 FROM ROOM r
    WHERE r.Gym_ID = m.Gym_ID
      AND NOT EXISTS (
          SELECT 1 FROM ROOM_MEMBER rm
          WHERE rm.Room_ID = r.Room_ID AND rm.Member_ID = m.Member_ID
      )
);

-- 12. Disjunctive and conjunctive predicates: active members with either premium membership
-- OR a training plan, while also belonging to a selected gym.
SELECT m.Member_ID, m.First_Name, m.Last_Name
FROM MEMBER m
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m.Membership_Plan_ID
WHERE m.Gym_ID = 1
  AND (mp.Price >= 300 OR m.Training_Plan_ID IS NOT NULL);

-- 13. RIGHT OUTER JOIN: list all rooms, including rooms with no equipment.
SELECT r.Room_ID, r.Room_Name, e.Equipment_Name
FROM EQUIPMENT e RIGHT JOIN ROOM r ON r.Room_ID = e.Room_ID
ORDER BY r.Room_ID, e.Equipment_Name;

-- 14. UPDATE demonstration. ROLLBACK restores the original value after inspection.
START TRANSACTION;
UPDATE EQUIPMENT
SET Maintenance_Status = 'Under Repair'
WHERE Equipment_ID = 1 AND Maintenance_Status = 'Operational';
SELECT Equipment_ID, Equipment_Name, Maintenance_Status FROM EQUIPMENT WHERE Equipment_ID = 1;
ROLLBACK;

-- 15. INSERT followed by DELETE of a dedicated test row; no permanent sample-data change.
START TRANSACTION;
INSERT INTO SHIFT (Day_Of_Week, Start_Time, End_Time)
VALUES ('Sunday', '09:00:00', '13:00:00');
SET @demo_shift_id = LAST_INSERT_ID();
SELECT * FROM SHIFT WHERE Shift_ID = @demo_shift_id;
DELETE FROM SHIFT WHERE Shift_ID = @demo_shift_id;
SELECT * FROM SHIFT WHERE Shift_ID = @demo_shift_id; -- expected: zero rows
COMMIT;

-- 16. Projection and selection: choose columns (projection) and filter rows (selection).
SELECT Member_ID, First_Name, Last_Name, Email
FROM MEMBER
WHERE Gym_ID = 1 AND Training_Plan_ID IS NULL;

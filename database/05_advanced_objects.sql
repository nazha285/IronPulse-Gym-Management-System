-- Advanced database objects: views, indexes, stored procedure and function.
USE gym_management_db;

-- Idempotent index installation: safe to rerun this script.
DROP INDEX IF EXISTS idx_member_gym_name ON MEMBER;
DROP INDEX IF EXISTS idx_payment_gym_date ON PAYMENT;
DROP INDEX IF EXISTS idx_payment_member_date ON PAYMENT;
DROP INDEX IF EXISTS idx_room_member_room_datetime ON ROOM_MEMBER;
DROP INDEX IF EXISTS idx_trainer_member_member_dates ON TRAINER_MEMBER;

-- Composite indexes support the actual application filters, joins and date histories.
CREATE INDEX idx_member_gym_name ON MEMBER (Gym_ID, Last_Name, First_Name);
CREATE INDEX idx_payment_gym_date ON PAYMENT (Gym_ID, Payment_Date);
CREATE INDEX idx_payment_member_date ON PAYMENT (Member_ID, Payment_Date);
CREATE INDEX idx_room_member_room_datetime ON ROOM_MEMBER (Room_ID, Access_DateTime);
CREATE INDEX idx_trainer_member_member_dates ON TRAINER_MEMBER (Member_ID, Start_Date, End_Date);

-- View 1: consolidated member profile (joins several normalized relations).
CREATE OR REPLACE VIEW vw_member_directory AS
SELECT m.Member_ID, m.First_Name, m.Last_Name, m.Email, g.Name AS Gym_Name,
       mp.Plan_Name AS Membership_Plan, mp.Duration_Months,
       tp.Plan_Name AS Training_Plan, pm.Method_Name AS Payment_Method
FROM MEMBER m
JOIN GYM g ON g.Gym_ID = m.Gym_ID
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m.Membership_Plan_ID
LEFT JOIN TRAINING_PLAN tp ON tp.Training_Plan_ID = m.Training_Plan_ID
JOIN PAYMENT_METHOD pm ON pm.Payment_Method_ID = m.Payment_Method_ID;

-- View 2: payment totals, including members with no payments.
CREATE OR REPLACE VIEW vw_member_payment_summary AS
SELECT m.Member_ID, m.Gym_ID, m.First_Name, m.Last_Name,
       COUNT(p.Payment_ID) AS Payment_Count,
       COALESCE(SUM(p.Amount), 0.00) AS Total_Paid,
       MAX(p.Payment_Date) AS Last_Payment_Date
FROM MEMBER m
LEFT JOIN PAYMENT p ON p.Member_ID = m.Member_ID AND p.Gym_ID = m.Gym_ID
GROUP BY m.Member_ID, m.Gym_ID, m.First_Name, m.Last_Name;

DELIMITER //
DROP FUNCTION IF EXISTS fn_member_total_paid//
CREATE FUNCTION fn_member_total_paid(p_member_id INT)
RETURNS DECIMAL(12,2)
READS SQL DATA
BEGIN
    DECLARE v_total DECIMAL(12,2) DEFAULT 0.00;
    SELECT COALESCE(SUM(Amount), 0.00) INTO v_total
    FROM PAYMENT WHERE Member_ID = p_member_id;
    RETURN v_total;
END//

DROP PROCEDURE IF EXISTS sp_member_payment_report//
CREATE PROCEDURE sp_member_payment_report(IN p_gym_id INT)
BEGIN
    SELECT Member_ID, First_Name, Last_Name, Payment_Count, Total_Paid, Last_Payment_Date
    FROM vw_member_payment_summary
    WHERE Gym_ID = p_gym_id
    ORDER BY Total_Paid DESC, Last_Name, First_Name;
END//
DELIMITER ;

-- Demonstrations:
-- SELECT * FROM vw_member_directory;
-- SELECT * FROM vw_member_payment_summary;
-- CALL sp_member_payment_report(1);
-- SELECT fn_member_total_paid(1) AS member_total_paid;

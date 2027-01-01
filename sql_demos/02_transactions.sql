-- TRANSACTION DEMONSTRATION (run each section separately in a SQL client)
USE gym_management_db;

-- COMMIT example: both changes become permanent as one unit.
START TRANSACTION;
INSERT INTO SHIFT (Day_Of_Week, Start_Time, End_Time)
VALUES ('Sunday', '09:00:00', '13:00:00');
SET @created_shift_id = LAST_INSERT_ID();
INSERT INTO TRAINER_SHIFT (Trainer_ID, Shift_ID)
VALUES (1, @created_shift_id);
COMMIT;

-- ROLLBACK example: both related inserts are undone as one unit.
START TRANSACTION;
INSERT INTO SHIFT (Day_Of_Week, Start_Time, End_Time)
VALUES ('Sunday', '14:00:00', '18:00:00');
SET @rolled_back_shift_id = LAST_INSERT_ID();
INSERT INTO TRAINER_SHIFT (Trainer_ID, Shift_ID)
VALUES (1, @rolled_back_shift_id);
ROLLBACK;
-- Verify: the temporary shift and its trainer link were both rolled back.

-- ACID explanation:
-- Atomicity: the two related inserts in the COMMIT example succeed or fail together.
-- Consistency: PK/FK/CHECK/UNIQUE constraints and triggers preserve valid states.
-- Isolation: concurrent transactions are isolated according to the DB isolation level.
-- Durability: committed changes persist after successful COMMIT.

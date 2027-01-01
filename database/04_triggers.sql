-- ============================================================================
-- GYM MANAGEMENT SYSTEM - CROSS-TABLE INTEGRITY TRIGGERS
-- Target: MariaDB LTS (Docker image in docker-compose.yml) / MySQL 8+
-- Run after 01_schema.sql, 02_data.sql and 03_accounts.sql.
-- These triggers enforce rules that ordinary foreign keys/CHECK constraints
-- cannot enforce because they compare rows in different tables.
-- ============================================================================

USE gym_management_db;

DELIMITER //

-- --------------------------------------------------------------------------
-- TRAINER_MEMBER: trainer and member must belong to the same gym, and neither
-- may have overlapping assignment date ranges with another assignment.
-- A NULL End_Date means the assignment is still active (open-ended).
-- --------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_tm_before_insert//
CREATE TRIGGER trg_tm_before_insert
BEFORE INSERT ON TRAINER_MEMBER
FOR EACH ROW
BEGIN
    DECLARE v_trainer_gym INT;
    DECLARE v_member_gym INT;
    DECLARE v_conflicts INT DEFAULT 0;

    SELECT Gym_ID INTO v_trainer_gym
      FROM TRAINER WHERE Trainer_ID = NEW.Trainer_ID FOR UPDATE;
    SELECT Gym_ID INTO v_member_gym
      FROM MEMBER WHERE Member_ID = NEW.Member_ID FOR UPDATE;

    IF v_trainer_gym IS NULL OR v_member_gym IS NULL OR v_trainer_gym <> v_member_gym THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Trainer and member must belong to the same gym.';
    END IF;

    SELECT COUNT(*) INTO v_conflicts
      FROM TRAINER_MEMBER tm
     WHERE (tm.Trainer_ID = NEW.Trainer_ID OR tm.Member_ID = NEW.Member_ID)
       AND tm.Start_Date <= COALESCE(NEW.End_Date, '9999-12-31')
       AND NEW.Start_Date <= COALESCE(tm.End_Date, '9999-12-31');

    IF v_conflicts > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Trainer or member already has an assignment during this date range.';
    END IF;
END//

DROP TRIGGER IF EXISTS trg_tm_before_update//
CREATE TRIGGER trg_tm_before_update
BEFORE UPDATE ON TRAINER_MEMBER
FOR EACH ROW
BEGIN
    DECLARE v_trainer_gym INT;
    DECLARE v_member_gym INT;
    DECLARE v_conflicts INT DEFAULT 0;

    SELECT Gym_ID INTO v_trainer_gym
      FROM TRAINER WHERE Trainer_ID = NEW.Trainer_ID FOR UPDATE;
    SELECT Gym_ID INTO v_member_gym
      FROM MEMBER WHERE Member_ID = NEW.Member_ID FOR UPDATE;

    IF v_trainer_gym IS NULL OR v_member_gym IS NULL OR v_trainer_gym <> v_member_gym THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Trainer and member must belong to the same gym.';
    END IF;

    SELECT COUNT(*) INTO v_conflicts
      FROM TRAINER_MEMBER tm
     WHERE tm.Assignment_ID <> OLD.Assignment_ID
       AND (tm.Trainer_ID = NEW.Trainer_ID OR tm.Member_ID = NEW.Member_ID)
       AND tm.Start_Date <= COALESCE(NEW.End_Date, '9999-12-31')
       AND NEW.Start_Date <= COALESCE(tm.End_Date, '9999-12-31');

    IF v_conflicts > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Trainer or member already has an assignment during this date range.';
    END IF;
END//

-- --------------------------------------------------------------------------
-- ROOM_MEMBER: room and member must belong to the same gym. A room's active
-- occupancy (Exit_DateTime IS NULL) may not exceed ROOM.Capacity.
-- Locking the ROOM row serializes concurrent check-ins for the same room.
-- --------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_room_member_before_insert//
CREATE TRIGGER trg_room_member_before_insert
BEFORE INSERT ON ROOM_MEMBER
FOR EACH ROW
BEGIN
    DECLARE v_room_gym INT;
    DECLARE v_room_capacity INT;
    DECLARE v_member_gym INT;
    DECLARE v_inside INT DEFAULT 0;

    SELECT Gym_ID, Capacity INTO v_room_gym, v_room_capacity
      FROM ROOM WHERE Room_ID = NEW.Room_ID FOR UPDATE;
    SELECT Gym_ID INTO v_member_gym
      FROM MEMBER WHERE Member_ID = NEW.Member_ID;

    IF v_room_gym IS NULL OR v_member_gym IS NULL OR v_room_gym <> v_member_gym THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Room and member must belong to the same gym.';
    END IF;

    IF NEW.Exit_DateTime IS NULL THEN
        SELECT COUNT(*) INTO v_inside
          FROM ROOM_MEMBER
         WHERE Room_ID = NEW.Room_ID AND Exit_DateTime IS NULL;

        IF v_inside >= v_room_capacity THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Room capacity reached. Check-in is not allowed.';
        END IF;
    END IF;
END//

DROP TRIGGER IF EXISTS trg_room_member_before_update//
CREATE TRIGGER trg_room_member_before_update
BEFORE UPDATE ON ROOM_MEMBER
FOR EACH ROW
BEGIN
    DECLARE v_room_gym INT;
    DECLARE v_room_capacity INT;
    DECLARE v_member_gym INT;
    DECLARE v_inside INT DEFAULT 0;

    SELECT Gym_ID, Capacity INTO v_room_gym, v_room_capacity
      FROM ROOM WHERE Room_ID = NEW.Room_ID FOR UPDATE;
    SELECT Gym_ID INTO v_member_gym
      FROM MEMBER WHERE Member_ID = NEW.Member_ID;

    IF v_room_gym IS NULL OR v_member_gym IS NULL OR v_room_gym <> v_member_gym THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Room and member must belong to the same gym.';
    END IF;

    IF NEW.Exit_DateTime IS NULL THEN
        SELECT COUNT(*) INTO v_inside
          FROM ROOM_MEMBER
         WHERE Room_ID = NEW.Room_ID
           AND Exit_DateTime IS NULL
           AND Access_ID <> OLD.Access_ID;

        IF v_inside >= v_room_capacity THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Room capacity reached. This visit cannot be reopened or moved into the room.';
        END IF;
    END IF;
END//

-- --------------------------------------------------------------------------
-- Parent-row protection: changing a gym assignment or reducing room capacity
-- must not invalidate already recorded assignment/access rows.
-- --------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_trainer_before_update//
CREATE TRIGGER trg_trainer_before_update
BEFORE UPDATE ON TRAINER
FOR EACH ROW
BEGIN
    DECLARE v_conflicts INT DEFAULT 0;
    IF NEW.Gym_ID <> OLD.Gym_ID THEN
        SELECT COUNT(*) INTO v_conflicts
          FROM TRAINER_MEMBER tm
          JOIN MEMBER m ON m.Member_ID = tm.Member_ID
         WHERE tm.Trainer_ID = OLD.Trainer_ID AND m.Gym_ID <> NEW.Gym_ID;
        IF v_conflicts > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Cannot move this trainer: existing member assignments belong to another gym.';
        END IF;
    END IF;
END//

DROP TRIGGER IF EXISTS trg_member_before_update//
CREATE TRIGGER trg_member_before_update
BEFORE UPDATE ON MEMBER
FOR EACH ROW
BEGIN
    DECLARE v_conflicts INT DEFAULT 0;
    IF NEW.Gym_ID <> OLD.Gym_ID THEN
        SELECT COUNT(*) INTO v_conflicts
          FROM TRAINER_MEMBER tm
          JOIN TRAINER t ON t.Trainer_ID = tm.Trainer_ID
         WHERE tm.Member_ID = OLD.Member_ID AND t.Gym_ID <> NEW.Gym_ID;
        IF v_conflicts > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Cannot move this member: existing trainer assignments belong to another gym.';
        END IF;

        SELECT COUNT(*) INTO v_conflicts
          FROM ROOM_MEMBER rm
          JOIN ROOM r ON r.Room_ID = rm.Room_ID
         WHERE rm.Member_ID = OLD.Member_ID AND r.Gym_ID <> NEW.Gym_ID;
        IF v_conflicts > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Cannot move this member: existing room visits belong to another gym.';
        END IF;
    END IF;
END//

DROP TRIGGER IF EXISTS trg_room_before_update//
CREATE TRIGGER trg_room_before_update
BEFORE UPDATE ON ROOM
FOR EACH ROW
BEGIN
    DECLARE v_conflicts INT DEFAULT 0;
    DECLARE v_inside INT DEFAULT 0;

    SELECT COUNT(*) INTO v_inside
      FROM ROOM_MEMBER
     WHERE Room_ID = OLD.Room_ID AND Exit_DateTime IS NULL;
    IF v_inside > NEW.Capacity THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot reduce room capacity below its current active occupancy.';
    END IF;

    IF NEW.Gym_ID <> OLD.Gym_ID THEN
        SELECT COUNT(*) INTO v_conflicts
          FROM ROOM_MEMBER rm
          JOIN MEMBER m ON m.Member_ID = rm.Member_ID
         WHERE rm.Room_ID = OLD.Room_ID AND m.Gym_ID <> NEW.Gym_ID;
        IF v_conflicts > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Cannot move this room: existing member visits belong to another gym.';
        END IF;
    END IF;
END//

DELIMITER ;

-- Trigger set installed: 7 triggers (assignment, room access, and parent-row protection).

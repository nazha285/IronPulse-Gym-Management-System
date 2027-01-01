-- =========================================================================
-- GYM MANAGEMENT SYSTEM - CORRECTED DATABASE SCHEMA
-- Aligned with: Gym Management System – Corrected Schema and Relational Algebra
-- MariaDB / MySQL compatible DDL
-- =========================================================================

CREATE DATABASE IF NOT EXISTS gym_management_db;
USE gym_management_db;

CREATE TABLE GYM (
    Gym_ID INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(100) NOT NULL,
    Location VARCHAR(255) NOT NULL,
    Phone_Number VARCHAR(50) NOT NULL
);

CREATE TABLE ROOM (
    Room_ID INT AUTO_INCREMENT PRIMARY KEY,
    Room_Name VARCHAR(100) NOT NULL,
    Capacity INT NOT NULL,
    Gym_ID INT NOT NULL,
    CONSTRAINT chk_room_capacity CHECK (Capacity > 0),
    CONSTRAINT fk_room_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE EQUIPMENT (
    Equipment_ID INT AUTO_INCREMENT PRIMARY KEY,
    Equipment_Name VARCHAR(100) NOT NULL,
    Category VARCHAR(100) NOT NULL,
    Maintenance_Status VARCHAR(50) NOT NULL DEFAULT 'Operational',
    Room_ID INT NOT NULL,
    CONSTRAINT fk_equipment_room FOREIGN KEY (Room_ID) REFERENCES ROOM(Room_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE TRAINER (
    Trainer_ID INT AUTO_INCREMENT PRIMARY KEY,
    First_Name VARCHAR(50) NOT NULL,
    Last_Name VARCHAR(50) NOT NULL,
    Specialization VARCHAR(100) NOT NULL,
    Phone_Number VARCHAR(50) NOT NULL,
    Gym_ID INT NOT NULL,
    CONSTRAINT fk_trainer_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE SHIFT (
    Shift_ID INT AUTO_INCREMENT PRIMARY KEY,
    Day_Of_Week VARCHAR(20) NOT NULL,
    Start_Time TIME NOT NULL,
    End_Time TIME NOT NULL,
    CONSTRAINT chk_shift_time CHECK (Start_Time < End_Time)
);

CREATE TABLE TRAINER_SHIFT (
    Trainer_ID INT NOT NULL,
    Shift_ID INT NOT NULL,
    PRIMARY KEY (Trainer_ID, Shift_ID),
    CONSTRAINT fk_ts_trainer FOREIGN KEY (Trainer_ID) REFERENCES TRAINER(Trainer_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_ts_shift FOREIGN KEY (Shift_ID) REFERENCES SHIFT(Shift_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE PAYMENT_METHOD (
    Payment_Method_ID INT AUTO_INCREMENT PRIMARY KEY,
    Method_Name VARCHAR(50) NOT NULL
);

CREATE TABLE GYM_PAYMENT_METHOD (
    Gym_ID INT NOT NULL,
    Payment_Method_ID INT NOT NULL,
    PRIMARY KEY (Gym_ID, Payment_Method_ID),
    CONSTRAINT fk_gpm_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_gpm_method FOREIGN KEY (Payment_Method_ID) REFERENCES PAYMENT_METHOD(Payment_Method_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE MEMBERSHIP_PLAN (
    Membership_Plan_ID INT AUTO_INCREMENT PRIMARY KEY,
    Plan_Name VARCHAR(100) NOT NULL,
    Duration_Months INT NOT NULL,
    Price DECIMAL(10,2) NOT NULL,
    Gym_ID INT NOT NULL,
    CONSTRAINT uq_membership_plan_gym UNIQUE (Gym_ID, Membership_Plan_ID),
    CONSTRAINT chk_membership_duration CHECK (Duration_Months > 0),
    CONSTRAINT chk_membership_price CHECK (Price >= 0),
    CONSTRAINT fk_memb_plan_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE TRAINING_PLAN (
    Training_Plan_ID INT AUTO_INCREMENT PRIMARY KEY,
    Plan_Name VARCHAR(100) NOT NULL,
    Price DECIMAL(10,2) NOT NULL,
    Description TEXT NULL,
    Gym_ID INT NOT NULL,
    CONSTRAINT uq_training_plan_gym UNIQUE (Gym_ID, Training_Plan_ID),
    CONSTRAINT chk_training_price CHECK (Price >= 0),
    CONSTRAINT fk_training_plan_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE MEMBER (
    Member_ID INT AUTO_INCREMENT PRIMARY KEY,
    First_Name VARCHAR(50) NOT NULL,
    Last_Name VARCHAR(50) NOT NULL,
    Email VARCHAR(100) NOT NULL UNIQUE,
    Phone_Number VARCHAR(50) NOT NULL,
    Membership_Start_Date DATE NOT NULL DEFAULT (CURRENT_DATE),
    Gym_ID INT NOT NULL,
    Membership_Plan_ID INT NOT NULL,
    Training_Plan_ID INT NULL,
    Payment_Method_ID INT NOT NULL,

    CONSTRAINT uq_member_id_gym UNIQUE (Member_ID, Gym_ID),
    CONSTRAINT fk_member_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_member_plan FOREIGN KEY (Gym_ID, Membership_Plan_ID)
        REFERENCES MEMBERSHIP_PLAN(Gym_ID, Membership_Plan_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_member_training_plan FOREIGN KEY (Gym_ID, Training_Plan_ID)
        REFERENCES TRAINING_PLAN(Gym_ID, Training_Plan_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_member_gym_payment FOREIGN KEY (Gym_ID, Payment_Method_ID)
        REFERENCES GYM_PAYMENT_METHOD(Gym_ID, Payment_Method_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE TRAINER_MEMBER (
    Assignment_ID INT AUTO_INCREMENT PRIMARY KEY,
    Trainer_ID INT NOT NULL,
    Member_ID INT NOT NULL,
    Start_Date DATE NOT NULL,
    End_Date DATE NULL,
    CONSTRAINT chk_end_date CHECK (End_Date IS NULL OR End_Date >= Start_Date),
    CONSTRAINT fk_tm_trainer FOREIGN KEY (Trainer_ID) REFERENCES TRAINER(Trainer_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_tm_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE PAYMENT (
    Payment_ID INT AUTO_INCREMENT PRIMARY KEY,
    Amount DECIMAL(10,2) NOT NULL,
    Payment_Date DATE NOT NULL DEFAULT (CURRENT_DATE),
    Member_ID INT NOT NULL,
    Gym_ID INT NOT NULL,
    Payment_Method_ID INT NOT NULL,
    CONSTRAINT chk_payment_amount CHECK (Amount > 0),
    CONSTRAINT fk_payment_member FOREIGN KEY (Member_ID, Gym_ID)
        REFERENCES MEMBER(Member_ID, Gym_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_payment_gym_payment FOREIGN KEY (Gym_ID, Payment_Method_ID)
        REFERENCES GYM_PAYMENT_METHOD(Gym_ID, Payment_Method_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE ROOM_MEMBER (
    Access_ID INT AUTO_INCREMENT PRIMARY KEY,
    Room_ID INT NOT NULL,
    Member_ID INT NOT NULL,
    Access_DateTime DATETIME NOT NULL,
    Exit_DateTime DATETIME NULL,
    CONSTRAINT chk_room_exit CHECK (Exit_DateTime IS NULL OR Exit_DateTime >= Access_DateTime),
    CONSTRAINT fk_rm_room FOREIGN KEY (Room_ID) REFERENCES ROOM(Room_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_rm_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Additional cross-table rules from the corrected design (see report):
-- 1) Trainer and assigned member must belong to the same gym.
-- 2) Room and accessing member must belong to the same gym.
-- 3) Active ROOM_MEMBER rows (Exit_DateTime IS NULL) must not exceed ROOM.Capacity.
-- 4) A trainer/member may have at most one current assignment.
-- These require triggers or equivalent application-level transactional checks.

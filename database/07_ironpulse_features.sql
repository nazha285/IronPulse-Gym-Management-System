USE gym_management_db;

-- Member experience and access-control extensions. Loaded once on first initialization.
ALTER TABLE MEMBER
  ADD COLUMN Gender ENUM('Female','Male','Other') NULL,
  ADD COLUMN Membership_End_Date DATE NULL,
  ADD COLUMN QR_Token CHAR(36) NULL;

UPDATE MEMBER m
JOIN MEMBERSHIP_PLAN mp ON mp.Membership_Plan_ID = m.Membership_Plan_ID
SET m.Membership_End_Date = DATE_ADD(m.Membership_Start_Date, INTERVAL mp.Duration_Months MONTH)
WHERE m.Membership_End_Date IS NULL;

UPDATE MEMBER SET QR_Token = UUID() WHERE QR_Token IS NULL;
ALTER TABLE MEMBER ADD UNIQUE KEY uq_member_qr_token (QR_Token);

CREATE TABLE GYM_ACCESS_SLOT (
  Slot_ID INT AUTO_INCREMENT PRIMARY KEY,
  Gym_ID INT NOT NULL,
  Day_Of_Week ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
  Access_Group ENUM('Female','Male','Mixed') NOT NULL,
  Start_Time TIME NOT NULL,
  End_Time TIME NOT NULL,
  Is_Active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT chk_access_slot_time CHECK (Start_Time < End_Time),
  CONSTRAINT fk_access_slot_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID) ON DELETE CASCADE
);

CREATE TABLE MEMBER_GOAL (
  Goal_ID INT AUTO_INCREMENT PRIMARY KEY,
  Member_ID INT NOT NULL,
  Weekly_Visit_Target INT NOT NULL DEFAULT 3,
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_member_goal (Member_ID),
  CONSTRAINT chk_weekly_target CHECK (Weekly_Visit_Target BETWEEN 1 AND 14),
  CONSTRAINT fk_goal_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE
);

CREATE TABLE TRAINING_BOOKING (
  Booking_ID INT AUTO_INCREMENT PRIMARY KEY,
  Member_ID INT NOT NULL,
  Trainer_ID INT NULL,
  Booking_Date DATE NOT NULL,
  Start_Time TIME NOT NULL,
  End_Time TIME NOT NULL,
  Booking_Type ENUM('Personal Training','Group Class') NOT NULL DEFAULT 'Personal Training',
  Status ENUM('Booked','Waitlisted','Cancelled','Completed') NOT NULL DEFAULT 'Booked',
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_booking_time CHECK (Start_Time < End_Time),
  CONSTRAINT fk_booking_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE,
  CONSTRAINT fk_booking_trainer FOREIGN KEY (Trainer_ID) REFERENCES TRAINER(Trainer_ID) ON DELETE SET NULL,
  INDEX idx_booking_date (Booking_Date, Start_Time)
);

CREATE TABLE TRAINER_RATING (
  Rating_ID INT AUTO_INCREMENT PRIMARY KEY,
  Member_ID INT NOT NULL,
  Trainer_ID INT NOT NULL,
  Rating TINYINT NOT NULL,
  Feedback VARCHAR(500) NULL,
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_trainer_rating CHECK (Rating BETWEEN 1 AND 5),
  CONSTRAINT fk_rating_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE,
  CONSTRAINT fk_rating_trainer FOREIGN KEY (Trainer_ID) REFERENCES TRAINER(Trainer_ID) ON DELETE CASCADE,
  UNIQUE KEY uq_member_trainer_rating (Member_ID, Trainer_ID)
);

CREATE TABLE MEMBER_REWARD (
  Reward_ID INT AUTO_INCREMENT PRIMARY KEY,
  Member_ID INT NOT NULL,
  Points INT NOT NULL DEFAULT 0,
  Reason VARCHAR(120) NOT NULL,
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reward_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE,
  INDEX idx_reward_member (Member_ID)
);

-- A sensible default schedule for the first gym. Managers can edit these slots in the app.
INSERT INTO GYM_ACCESS_SLOT (Gym_ID, Day_Of_Week, Access_Group, Start_Time, End_Time)
SELECT g.Gym_ID, d.Day_Of_Week, s.Access_Group, s.Start_Time, s.End_Time
FROM GYM g
CROSS JOIN (
  SELECT 'Monday' AS Day_Of_Week UNION ALL SELECT 'Tuesday' UNION ALL SELECT 'Wednesday'
  UNION ALL SELECT 'Thursday' UNION ALL SELECT 'Friday' UNION ALL SELECT 'Saturday' UNION ALL SELECT 'Sunday'
) d
CROSS JOIN (
  SELECT 'Female' AS Access_Group, '07:00:00' AS Start_Time, '11:00:00' AS End_Time
  UNION ALL SELECT 'Mixed', '11:00:00', '15:00:00'
  UNION ALL SELECT 'Male', '15:00:00', '21:00:00'
) s
WHERE NOT EXISTS (SELECT 1 FROM GYM_ACCESS_SLOT x WHERE x.Gym_ID = g.Gym_ID);

INSERT INTO MEMBER_GOAL (Member_ID, Weekly_Visit_Target)
SELECT Member_ID, 3 FROM MEMBER
WHERE Member_ID NOT IN (SELECT Member_ID FROM MEMBER_GOAL);


CREATE TABLE MEMBER_DISCOUNT (
  Discount_ID INT AUTO_INCREMENT PRIMARY KEY,
  Member_ID INT NOT NULL,
  Discount_Percent DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  Status ENUM('Available','Applied') NOT NULL DEFAULT 'Available',
  Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Applied_Payment_ID INT NULL,
  CONSTRAINT chk_discount_percent CHECK (Discount_Percent BETWEEN 1 AND 100),
  CONSTRAINT fk_discount_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE,
  CONSTRAINT fk_discount_payment FOREIGN KEY (Applied_Payment_ID) REFERENCES PAYMENT(Payment_ID) ON DELETE SET NULL,
  INDEX idx_discount_member_status (Member_ID,Status)
);

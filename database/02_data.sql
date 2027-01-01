-- =========================================================================
-- GYM MANAGEMENT SYSTEM - SAMPLE DATA
-- Run schema.sql first.
-- =========================================================================

USE gym_management_db;

INSERT INTO GYM (Gym_ID, Name, Location, Phone_Number) VALUES
(1, 'FitGym Downtown', '123 Main St', '555-0100'),
(2, 'PowerHouse West', '456 West Ave', '555-0200');

INSERT INTO ROOM (Room_ID, Room_Name, Capacity, Gym_ID) VALUES
(1, 'Main Weight Room', 25, 1),
(2, 'Cardio Studio', 30, 1),
(3, 'Crossfit Box', 15, 2);

INSERT INTO EQUIPMENT (Equipment_ID, Equipment_Name, Category, Maintenance_Status, Room_ID) VALUES
(1, 'Treadmill A1', 'Cardio', 'Operational', 2),
(2, 'Bench Press #1', 'Strength', 'Under Repair', 1),
(3, 'Rowing Machine', 'Cardio', 'Operational', 2);

INSERT INTO TRAINER (Trainer_ID, First_Name, Last_Name, Specialization, Phone_Number, Gym_ID) VALUES
(1, 'Alice', 'Smith', 'Bodybuilding', '555-1111', 1),
(2, 'Bob', 'Johnson', 'Crossfit', '555-2222', 2);

INSERT INTO SHIFT (Shift_ID, Day_Of_Week, Start_Time, End_Time) VALUES
(1, 'Monday', '08:00:00', '16:00:00'),
(2, 'Wednesday', '12:00:00', '20:00:00');

INSERT INTO TRAINER_SHIFT (Trainer_ID, Shift_ID) VALUES
(1, 1),
(2, 2);

INSERT INTO PAYMENT_METHOD (Payment_Method_ID, Method_Name) VALUES
(1, 'Credit Card'),
(2, 'Cash'),
(3, 'Bank Transfer');

INSERT INTO GYM_PAYMENT_METHOD (Gym_ID, Payment_Method_ID) VALUES
(1, 1),
(1, 2),
(2, 1);

INSERT INTO MEMBERSHIP_PLAN (Membership_Plan_ID, Plan_Name, Duration_Months, Price, Gym_ID) VALUES
(1, 'Annual VIP', 12, 600.00, 1),
(2, 'Monthly Basic', 1, 60.00, 1),
(3, 'Standard 6-Month', 6, 300.00, 2);

INSERT INTO TRAINING_PLAN (Training_Plan_ID, Plan_Name, Price, Description, Gym_ID) VALUES
(1, 'Hypertrophy Pro', 150.00, 'Advanced muscle building routine', 1),
(2, 'Fat Loss Express', 100.00, 'High-intensity cardio and fat loss', 2);

INSERT INTO MEMBER (Member_ID, First_Name, Last_Name, Email, Phone_Number, Membership_Start_Date, Gym_ID, Membership_Plan_ID, Training_Plan_ID, Payment_Method_ID) VALUES
(1, 'John', 'Doe', 'john.doe@email.com', '555-9001', '2026-01-01', 1, 1, 1, 1),
(2, 'Jane', 'Roe', 'jane.roe@email.com', '555-9002', '2026-02-01', 1, 2, NULL, 2),
(3, 'Sam', 'Wilson', 'sam.wilson@email.com', '555-9003', '2026-01-15', 2, 3, 2, 1);

INSERT INTO TRAINER_MEMBER (Assignment_ID, Trainer_ID, Member_ID, Start_Date, End_Date) VALUES
(1, 1, 1, '2026-01-02', NULL),
(2, 2, 3, '2026-01-20', '2026-02-20');

INSERT INTO PAYMENT (Payment_ID, Amount, Payment_Date, Member_ID, Gym_ID, Payment_Method_ID) VALUES
(1, 600.00, '2026-01-01', 1, 1, 1),
(2, 60.00, '2026-02-01', 2, 1, 2);

INSERT INTO ROOM_MEMBER (Access_ID, Room_ID, Member_ID, Access_DateTime, Exit_DateTime) VALUES
(1, 1, 1, '2026-01-05 10:30:00', '2026-01-05 11:10:00'),
(2, 2, 1, '2026-01-05 11:15:00', '2026-01-05 12:00:00'),
(3, 1, 2, '2026-02-02 14:00:00', NULL);

-- Additional realistic records: expands the working dataset beyond the minimum 20 rows.


INSERT INTO ROOM (Room_ID, Room_Name, Capacity, Gym_ID) VALUES
(4, 'Functional Training Studio', 18, 1),
(5, 'Cycling Room', 22, 1),
(6, 'Recovery and Stretching Room', 12, 2);

INSERT INTO EQUIPMENT (Equipment_ID, Equipment_Name, Category, Maintenance_Status, Room_ID) VALUES
(4, 'Treadmill A2', 'Cardio', 'Operational', 2),
(5, 'Elliptical E1', 'Cardio', 'Operational', 2),
(6, 'Squat Rack S1', 'Strength', 'Operational', 1),
(7, 'Dumbbell Set 1', 'Strength', 'Operational', 1),
(8, 'Kettlebell Set', 'Functional', 'Operational', 4),
(9, 'Battle Ropes', 'Functional', 'Operational', 4),
(10, 'Spin Bike C1', 'Cardio', 'Operational', 5),
(11, 'Spin Bike C2', 'Cardio', 'Under Repair', 5),
(12, 'Yoga Mat Set', 'Recovery', 'Operational', 6),
(13, 'Foam Roller Set', 'Recovery', 'Operational', 6),
(14, 'Cable Machine', 'Strength', 'Operational', 1),
(15, 'Rowing Machine R2', 'Cardio', 'Operational', 2);

INSERT INTO TRAINER (Trainer_ID, First_Name, Last_Name, Specialization, Phone_Number, Gym_ID) VALUES
(3, 'Maya', 'Khalil', 'Pilates', '555-2301', 1),
(4, 'Omar', 'Haddad', 'Strength Training', '555-2302', 1),
(5, 'Lina', 'Nasser', 'Yoga', '555-2303', 2),
(6, 'Karim', 'Saleh', 'Functional Fitness', '555-2304', 2);

INSERT INTO SHIFT (Shift_ID, Day_Of_Week, Start_Time, End_Time) VALUES
(3, 'Tuesday', '07:00:00', '15:00:00'),
(4, 'Thursday', '14:00:00', '22:00:00'),
(5, 'Friday', '08:00:00', '16:00:00'),
(6, 'Saturday', '09:00:00', '17:00:00');

INSERT INTO TRAINER_SHIFT (Trainer_ID, Shift_ID) VALUES
(3, 3), (4, 4), (5, 5), (6, 6);

INSERT INTO MEMBER (Member_ID, First_Name, Last_Name, Email, Phone_Number, Membership_Start_Date, Gym_ID, Membership_Plan_ID, Training_Plan_ID, Payment_Method_ID) VALUES
(4, 'Emma', 'Brown', 'emma.brown4@example.com', '555-9100', '2026-01-01', 1, 1, NULL, 1),
(5, 'Noah', 'Davis', 'noah.davis5@example.com', '555-9101', '2026-02-02', 1, 2, 1, 1),
(6, 'Olivia', 'Miller', 'olivia.miller6@example.com', '555-9102', '2026-03-03', 1, 1, 1, 1),
(7, 'Liam', 'Wilson', 'liam.wilson7@example.com', '555-9103', '2026-04-04', 1, 2, NULL, 1),
(8, 'Ava', 'Moore', 'ava.moore8@example.com', '555-9104', '2026-05-05', 1, 1, 1, 1),
(9, 'Ethan', 'Taylor', 'ethan.taylor9@example.com', '555-9105', '2026-06-06', 1, 2, 1, 1),
(10, 'Mia', 'Anderson', 'mia.anderson10@example.com', '555-9106', '2026-07-07', 1, 1, NULL, 1),
(11, 'Lucas', 'Thomas', 'lucas.thomas11@example.com', '555-9107', '2026-08-08', 1, 2, 1, 1),
(12, 'Sophia', 'Jackson', 'sophia.jackson12@example.com', '555-9108', '2026-09-09', 1, 1, 1, 1),
(13, 'Mason', 'White', 'mason.white13@example.com', '555-9109', '2026-10-10', 1, 2, NULL, 1),
(14, 'Isabella', 'Harris', 'isabella.harris14@example.com', '555-9110', '2026-01-11', 1, 1, 1, 1),
(15, 'Logan', 'Martin', 'logan.martin15@example.com', '555-9111', '2026-02-12', 1, 2, 1, 1),
(16, 'Amelia', 'Thompson', 'amelia.thompson16@example.com', '555-9112', '2026-03-13', 1, 1, NULL, 1),
(17, 'James', 'Garcia', 'james.garcia17@example.com', '555-9113', '2026-04-14', 1, 2, 1, 1),
(18, 'Harper', 'Martinez', 'harper.martinez18@example.com', '555-9114', '2026-05-15', 2, 3, 2, 1),
(19, 'Benjamin', 'Robinson', 'benjamin.robinson19@example.com', '555-9115', '2026-06-16', 2, 3, NULL, 1),
(20, 'Evelyn', 'Clark', 'evelyn.clark20@example.com', '555-9116', '2026-07-17', 2, 3, 2, 1),
(21, 'Elijah', 'Lewis', 'elijah.lewis21@example.com', '555-9117', '2026-08-18', 2, 3, 2, 1),
(22, 'Abigail', 'Lee', 'abigail.lee22@example.com', '555-9118', '2026-09-19', 2, 3, NULL, 1),
(23, 'Henry', 'Walker', 'henry.walker23@example.com', '555-9119', '2026-10-20', 2, 3, 2, 1),
(24, 'Ella', 'Hall', 'ella.hall24@example.com', '555-9120', '2026-01-21', 2, 3, 2, 1),
(25, 'Alexander', 'Young', 'alexander.young25@example.com', '555-9121', '2026-02-22', 2, 3, NULL, 1);

INSERT INTO PAYMENT (Payment_ID, Amount, Payment_Date, Member_ID, Gym_ID, Payment_Method_ID) VALUES
(4, 60.00, '2026-01-01', 4, 1, 1),
(5, 120.00, '2026-02-02', 5, 1, 2),
(6, 150.00, '2026-03-03', 6, 1, 1),
(7, 300.00, '2026-04-04', 7, 1, 2),
(8, 600.00, '2026-05-05', 8, 1, 1),
(9, 60.00, '2026-06-06', 9, 1, 2),
(10, 120.00, '2026-07-07', 10, 1, 1),
(11, 150.00, '2026-08-08', 11, 1, 2),
(12, 300.00, '2026-09-09', 12, 1, 1),
(13, 600.00, '2026-10-10', 13, 1, 2),
(14, 60.00, '2026-01-11', 14, 1, 1),
(15, 120.00, '2026-02-12', 15, 1, 2),
(16, 150.00, '2026-03-13', 16, 1, 1),
(17, 300.00, '2026-04-14', 17, 1, 2),
(18, 600.00, '2026-05-15', 18, 2, 1),
(19, 60.00, '2026-06-16', 19, 2, 1),
(20, 120.00, '2026-07-17', 20, 2, 1),
(21, 150.00, '2026-08-18', 21, 2, 1),
(22, 300.00, '2026-09-19', 22, 2, 1),
(23, 600.00, '2026-10-20', 23, 2, 1),
(24, 60.00, '2026-01-21', 24, 2, 1),
(25, 120.00, '2026-02-22', 25, 2, 1);

INSERT INTO ROOM_MEMBER (Access_ID, Room_ID, Member_ID, Access_DateTime, Exit_DateTime) VALUES
(4, 1, 4, '2026-03-01 10:00:00', '2026-03-01 11:00:00'),
(5, 2, 5, '2026-03-02 10:00:00', '2026-03-02 11:00:00'),
(6, 4, 6, '2026-03-03 10:00:00', '2026-03-03 11:00:00'),
(7, 5, 7, '2026-03-04 10:00:00', '2026-03-04 11:00:00'),
(8, 1, 8, '2026-03-05 10:00:00', '2026-03-05 11:00:00'),
(9, 2, 9, '2026-03-06 10:00:00', '2026-03-06 11:00:00'),
(10, 4, 10, '2026-03-07 10:00:00', '2026-03-07 11:00:00'),
(11, 5, 11, '2026-03-08 10:00:00', '2026-03-08 11:00:00'),
(12, 1, 12, '2026-03-09 10:00:00', '2026-03-09 11:00:00'),
(13, 2, 13, '2026-03-10 10:00:00', '2026-03-10 11:00:00'),
(14, 4, 14, '2026-03-11 10:00:00', '2026-03-11 11:00:00'),
(15, 5, 15, '2026-03-12 10:00:00', '2026-03-12 11:00:00'),
(16, 1, 16, '2026-03-13 10:00:00', '2026-03-13 11:00:00'),
(17, 2, 17, '2026-03-14 10:00:00', '2026-03-14 11:00:00'),
(18, 3, 18, '2026-03-15 10:00:00', '2026-03-15 11:00:00'),
(19, 6, 19, '2026-03-16 10:00:00', '2026-03-16 11:00:00'),
(20, 3, 20, '2026-03-17 10:00:00', '2026-03-17 11:00:00'),
(21, 6, 21, '2026-03-18 10:00:00', '2026-03-18 11:00:00'),
(22, 3, 22, '2026-03-19 10:00:00', '2026-03-19 11:00:00'),
(23, 6, 23, '2026-03-20 10:00:00', '2026-03-20 11:00:00'),
(24, 3, 24, '2026-03-21 10:00:00', '2026-03-21 11:00:00'),
(25, 6, 25, '2026-03-22 10:00:00', '2026-03-22 11:00:00');


INSERT INTO TRAINER_MEMBER (Assignment_ID, Trainer_ID, Member_ID, Start_Date, End_Date) VALUES
(3, 3, 4, '2026-01-10', '2026-02-10'),
(4, 4, 5, '2026-01-12', '2026-02-12'),
(5, 5, 18, '2026-01-15', '2026-02-15'),
(6, 6, 19, '2026-01-18', '2026-02-18');


-- Additional history for meaningful correlated-average and relational-division tests.
-- Member 1 has visited every room in Gym 1 (rooms 1, 2, 4 and 5).
INSERT INTO ROOM_MEMBER (Access_ID, Room_ID, Member_ID, Access_DateTime, Exit_DateTime) VALUES
(26, 4, 1, '2026-04-01 09:00:00', '2026-04-01 09:45:00'),
(27, 5, 1, '2026-04-02 09:00:00', '2026-04-02 09:45:00'),
-- Member 18 has visited every room in Gym 2 (rooms 3 and 6).
(28, 6, 18, '2026-04-03 09:00:00', '2026-04-03 09:45:00');

-- Multiple payments per member make per-member averages and payment histories meaningful.
INSERT INTO PAYMENT (Payment_ID, Amount, Payment_Date, Member_ID, Gym_ID, Payment_Method_ID) VALUES
(26, 75.00, '2026-02-01', 1, 1, 1),
(27, 100.00, '2026-03-01', 1, 1, 1),
(28, 80.00, '2026-03-02', 5, 1, 2),
(29, 200.00, '2026-04-03', 6, 1, 1),
(30, 50.00, '2026-04-04', 18, 2, 1);

-- Login accounts (USER_ACCOUNT) and demo logins. Demo password for all: Password123
USE gym_management_db;

CREATE TABLE IF NOT EXISTS USER_ACCOUNT (
    Account_ID INT AUTO_INCREMENT PRIMARY KEY,
    Email VARCHAR(100) NOT NULL UNIQUE,
    Password_Hash VARCHAR(255) DEFAULT NULL,
    Role ENUM('manager','trainer','member') NOT NULL,
    Status ENUM('invited','active') NOT NULL DEFAULT 'active',
    Gym_ID INT DEFAULT NULL,
    Member_ID INT DEFAULT NULL UNIQUE,
    Trainer_ID INT DEFAULT NULL UNIQUE,
    CONSTRAINT fk_ua_gym FOREIGN KEY (Gym_ID) REFERENCES GYM(Gym_ID) ON DELETE CASCADE,
    CONSTRAINT fk_ua_member FOREIGN KEY (Member_ID) REFERENCES MEMBER(Member_ID) ON DELETE CASCADE,
    CONSTRAINT fk_ua_trainer FOREIGN KEY (Trainer_ID) REFERENCES TRAINER(Trainer_ID) ON DELETE CASCADE,
    CONSTRAINT chk_ua_role CHECK (
        (Role = 'manager' AND Gym_ID IS NOT NULL AND Member_ID IS NULL AND Trainer_ID IS NULL) OR
        (Role = 'member'  AND Member_ID IS NOT NULL AND Trainer_ID IS NULL) OR
        (Role = 'trainer' AND Trainer_ID IS NOT NULL AND Member_ID IS NULL)
    )
);

INSERT IGNORE INTO USER_ACCOUNT (Email, Password_Hash, Role, Status, Gym_ID, Member_ID, Trainer_ID) VALUES
('manager1@gym.com',     '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'manager', 'active', 1, NULL, NULL),
('manager2@gym.com',     '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'manager', 'active', 2, NULL, NULL),
('alice.smith@gym.com',  '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'trainer', 'active', NULL, NULL, 1),
('bob.johnson@gym.com',  '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'trainer', 'active', NULL, NULL, 2),
('john.doe@email.com',   '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'member',  'active', NULL, 1, NULL),
('jane.roe@email.com',   '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'member',  'active', NULL, 2, NULL),
('sam.wilson@email.com', '5f2a9c1e7b3d4a86c0e1f2a3b4c5d6e7$3f0189b2416f72dc22f1edc73baa00724ffbcc4479190325e4945d2bd9d07b38', 'member',  'active', NULL, 3, NULL);

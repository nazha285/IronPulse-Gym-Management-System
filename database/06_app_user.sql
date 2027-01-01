-- Dedicated application account: do not connect the API as MariaDB root.
USE mysql;
CREATE USER IF NOT EXISTS 'gym_app'@'%' IDENTIFIED BY 'IronPulse_Local_2026!';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON gym_management_db.* TO 'gym_app'@'%';
FLUSH PRIVILEGES;

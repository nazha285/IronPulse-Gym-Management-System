-- SECURITY DEMONSTRATION (MariaDB; execute as an administrative account)
USE gym_management_db;

-- Recreate the demo account so old grants cannot contaminate this test.
DROP USER IF EXISTS 'gym_readonly'@'%';
CREATE USER 'gym_readonly'@'%' IDENTIFIED BY 'ReadOnly_Demo_2026!';
-- Grant SELECT only on selected tables; deliberately exclude PAYMENT.
GRANT SELECT ON gym_management_db.GYM TO 'gym_readonly'@'%';
GRANT SELECT ON gym_management_db.MEMBER TO 'gym_readonly'@'%';
GRANT SELECT ON gym_management_db.MEMBERSHIP_PLAN TO 'gym_readonly'@'%';
SHOW GRANTS FOR 'gym_readonly'@'%';

-- REVOKE removes the MEMBER permission; verify it is absent.
REVOKE SELECT ON gym_management_db.MEMBER FROM 'gym_readonly'@'%';
SHOW GRANTS FOR 'gym_readonly'@'%';

-- Restore it for a repeatable demonstration, then optionally remove the account.
GRANT SELECT ON gym_management_db.MEMBER TO 'gym_readonly'@'%';
-- DROP USER 'gym_readonly'@'%';

-- SQL injection: compare the unsafe construction with the safe parameterized query.
-- NEVER execute the unsafe statement with untrusted input.
-- Unsafe Python construction (vulnerable):
-- email = "' OR '1'='1' -- "
-- sql = "SELECT * FROM USER_ACCOUNT WHERE Email = '" + email + "'"
-- cursor.execute(sql)  # input becomes executable SQL syntax
--
-- Safe Python parameterization (used throughout this application):
-- cursor.execute("SELECT * FROM USER_ACCOUNT WHERE Email = %s", (email,))
-- The SQL structure and the user value are sent separately. Do not concatenate
-- user input into SQL. Any dynamic identifiers must come from fixed allow-lists.

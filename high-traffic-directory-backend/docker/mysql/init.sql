-- Least-privilege MySQL application user initialization
-- Ensures application runtime user cannot access other databases, read/write OS files (FILE), or escalate grants.
CREATE DATABASE IF NOT EXISTS `scalestack_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'scalestack_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
    ON `scalestack_db`.*
    TO 'scalestack_user'@'%';
FLUSH PRIVILEGES;

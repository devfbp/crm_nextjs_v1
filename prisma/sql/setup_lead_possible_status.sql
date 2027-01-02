-- RM lead status rules, and the requests that need a manager's permission (MySQL 8).
-- Safe to run again: existing tables and rules are left alone.
-- Afterwards: npx prisma generate, build, restart. Run this BEFORE starting the new code.

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- 1. What an RM can change a status to. Changes here work at once, without a new build.
--    from_status_id, to_status_id: lead_status.lead_status_id
--    no_of_time:      how many times an RM can do it, 0 = no limit
--    permission_need: 1 = the RM's manager has to do it, 0 = the RM can
--    flag:            0 = in use, 1 = switched off
CREATE TABLE IF NOT EXISTS `lead_possible_status` (
  `lead_possible_status_id` INT NOT NULL AUTO_INCREMENT,
  `from_status_id` INT NOT NULL,
  `to_status_id` INT NOT NULL,
  `no_of_time` INT NOT NULL DEFAULT 0,
  `permission_need` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NULL,
  `created_by` INT NULL,
  `modified_at` DATETIME NULL,
  `modified_by` INT NULL,
  `company_id` INT NOT NULL DEFAULT 0,
  `flag` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`lead_possible_status_id`),
  UNIQUE KEY `uq_possible_status` (`from_status_id`, `to_status_id`, `company_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. A status an RM asked for that is waiting for the manager.
--    flag: 0 = waiting, 1 = finished
CREATE TABLE IF NOT EXISTS `lead_status_request` (
  `lead_status_request_id` INT NOT NULL AUTO_INCREMENT,
  `lead_id` INT NOT NULL,
  `from_status_id` INT NOT NULL,
  `to_status_id` INT NOT NULL,
  `manager_id` INT NOT NULL,
  `remarks` TEXT NULL,
  `created_at` DATETIME NULL,
  `created_by` INT NULL,
  `modified_at` DATETIME NULL,
  `modified_by` INT NULL,
  `company_id` INT NOT NULL DEFAULT 0,
  `flag` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`lead_status_request_id`),
  KEY `idx_lsr_lead` (`lead_id`, `flag`),
  KEY `idx_lsr_manager` (`manager_id`, `flag`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. The rules. 1 New, 2 In process, 3 Follow Up, 4 Site Visit Fixed, 5 Site Visit Done, 6 Dead, 7 Closed
INSERT IGNORE INTO `lead_possible_status`
  (`from_status_id`, `to_status_id`, `no_of_time`, `permission_need`, `created_at`) VALUES
  (1, 6, 0, 0, UTC_TIMESTAMP()), -- New > Dead
  (1, 2, 0, 0, UTC_TIMESTAMP()), -- New > In process
  (1, 3, 0, 0, UTC_TIMESTAMP()), -- New > Follow Up
  (1, 5, 0, 0, UTC_TIMESTAMP()), -- New > Site Visit Done
  (2, 3, 0, 0, UTC_TIMESTAMP()), -- In process > Follow Up
  (2, 4, 0, 0, UTC_TIMESTAMP()), -- In process > Site Visit Fixed
  (2, 6, 0, 0, UTC_TIMESTAMP()), -- In process > Dead
  (2, 5, 0, 0, UTC_TIMESTAMP()), -- In process > Site Visit Done
  (3, 3, 5, 0, UTC_TIMESTAMP()), -- Follow Up > Follow Up again, 5 times
  (3, 4, 0, 0, UTC_TIMESTAMP()), -- Follow Up > Site Visit Fixed
  (3, 5, 0, 0, UTC_TIMESTAMP()), -- Follow Up > Site Visit Done
  (3, 6, 0, 1, UTC_TIMESTAMP()), -- Follow Up > Dead, needs the manager
  (4, 5, 0, 0, UTC_TIMESTAMP()), -- Site Visit Fixed > Site Visit Done
  (4, 7, 0, 0, UTC_TIMESTAMP()), -- Site Visit Fixed > Closed
  (4, 6, 0, 1, UTC_TIMESTAMP()), -- Site Visit Fixed > Dead, needs the manager
  (5, 7, 0, 0, UTC_TIMESTAMP()), -- Site Visit Done > Closed
  (5, 6, 0, 1, UTC_TIMESTAMP()); -- Site Visit Done > Dead, needs the manager

-- 4. Check: 17 rules, 3 of them need the manager
SELECT COUNT(*) AS rules, SUM(permission_need) AS need_manager FROM `lead_possible_status` WHERE flag = 0;

-- ONE SCRIPT FOR THE LIVE DATABASE (MySQL 8): lead numbers and site visit photos.
--
-- Take a backup first. Safe to run again: what is already there is left alone.
-- It does the same as backfill_lead_numbers.sql and add_lead_number_to_leads_view.sql,
-- and also creates the lead_docs table for the site visit photos.
--
-- Afterwards, on the server: npx prisma generate, build, restart.
-- Do NOT run "prisma db pull" on a database without this script: it removes
-- lead_number and lead_docs from schema.prisma, and then search and photos fail.

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SET SESSION lc_time_names = 'en_US';

-- 1. Table for the site visit photos
CREATE TABLE IF NOT EXISTS `lead_docs` (
  `lead_doc_id` INT NOT NULL AUTO_INCREMENT,
  `lead_doc_name` VARCHAR(200) NOT NULL,
  `lead_id` INT NOT NULL,
  `file_path` VARCHAR(200) NULL,
  `created_at` DATETIME NULL,
  `created_by` INT NULL,
  `modified_at` DATETIME NULL,
  `modified_by` INT NULL,
  `company_id` INT NOT NULL DEFAULT 0,
  `flag` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`lead_doc_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. Column for the lead number
SET @sql = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'lead' AND column_name = 'lead_number') = 0,
  'ALTER TABLE `lead` ADD COLUMN `lead_number` VARCHAR(200) NULL AFTER `lead_id`',
  'DO 0');
PREPARE step FROM @sql; EXECUTE step; DEALLOCATE PREPARE step;

-- 3. Number the leads that have none: 2027_JAN_007 (see backfill_lead_numbers.sql)
UPDATE `lead` AS l
JOIN (
  SELECT
    missing.lead_id,
    missing.prefix,
    ROW_NUMBER() OVER (PARTITION BY missing.prefix ORDER BY missing.lead_id)
      + COALESCE(used.last_count, 0) AS lead_count
  FROM (
    SELECT
      lead_id,
      UPPER(DATE_FORMAT(
        COALESCE(created_at, modified_at, UTC_TIMESTAMP()) + INTERVAL 330 MINUTE,
        '%Y_%b_'
      )) AS prefix
    FROM `lead`
    WHERE lead_number IS NULL OR lead_number = ''
  ) AS missing
  LEFT JOIN (
    SELECT
      LEFT(lead_number, 9) AS prefix,
      MAX(CAST(SUBSTRING(lead_number, 10) AS UNSIGNED)) AS last_count
    FROM `lead`
    WHERE lead_number REGEXP '^[0-9]{4}_[A-Z]{3}_[0-9]+$'
    GROUP BY LEFT(lead_number, 9)
  ) AS used ON used.prefix = missing.prefix
) AS numbered ON numbered.lead_id = l.lead_id
SET l.lead_number = CONCAT(
  numbered.prefix,
  LPAD(numbered.lead_count, GREATEST(3, CHAR_LENGTH(numbered.lead_count)), '0')
);

-- 4. Never the same number twice
SET @sql = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = DATABASE() AND table_name = 'lead' AND index_name = 'uq_lead_number') = 0,
  'CREATE UNIQUE INDEX uq_lead_number ON `lead` (lead_number)',
  'DO 0');
PREPARE step FROM @sql; EXECUTE step; DEALLOCATE PREPARE step;

-- 5. Lead number in the view used by the leads list and the search
CREATE OR REPLACE VIEW `leads_view` AS
SELECT
  l.`lead_id` AS `lead_id`,
  l.`lead_number` AS `lead_number`,
  l.`customer_name` AS `customer_name`,
  l.`rm_user_id` AS `rm_user_id`,
  u.`name` AS `assigned_to`,
  ss.`sub_source_name` AS `sub_source_name`,
  l.`mobile_no` AS `mobile_no`,
  p.`project_id` AS `project_id`,
  p.`project_name` AS `project_name`,
  ls.`lead_status_name` AS `status`,
  l.`lead_status_id` AS `status_id`,
  l.`created_at` AS `created_at`,
  l.`modified_at` AS `modified_at`,
  ls.`label_color` AS `status_color`,
  l.`schedule_date` AS `schedule_date`,
  l.`flag` AS `flag`
FROM `lead` AS l
JOIN `lead_status` AS ls ON l.`lead_status_id` = ls.`lead_status_id`
JOIN `project` AS p ON l.`project_id` = p.`project_id`
JOIN `user` AS u ON l.`rm_user_id` = u.`user_id`
JOIN `sub_source` AS ss ON l.`sub_source_id` = ss.`sub_source_id`;

-- 6. Check: without_number 0, duplicates 0, photo_table 1
SELECT
  COALESCE(SUM(lead_number IS NULL OR lead_number = ''), 0) AS without_number,
  COUNT(lead_number) - COUNT(DISTINCT lead_number) AS duplicates,
  (SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = DATABASE() AND table_name = 'lead_docs') AS photo_table
FROM `lead`;

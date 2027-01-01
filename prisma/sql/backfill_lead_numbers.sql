-- One-time script: gives every existing lead a lead_number (MySQL 8).
--
--   Format: year_month_count, e.g. 2027_JAN_007
--   The count starts again at 001 each month and follows lead_id, so the oldest
--   lead of a month is 001. From 1000 on it simply has more digits.
--   Year and month come from created_at, in India time (the database stores UTC).
--
-- Take a backup of `lead` first. Only leads without a number are changed, and
-- counting continues after the highest number already used in that month, so
-- steps 1 and 2 are safe to run again.

-- STEP 0. Only if this database does not have the column yet: remove the "-- ".
-- ALTER TABLE `lead` ADD COLUMN `lead_number` VARCHAR(200) NULL AFTER `lead_id`;

-- STEP 1. Number the existing leads.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SET SESSION lc_time_names = 'en_US';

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
-- LPAD alone would cut 1000 down to 100
SET l.lead_number = CONCAT(
  numbered.prefix,
  LPAD(numbered.lead_count, GREATEST(3, CHAR_LENGTH(numbered.lead_count)), '0')
);

-- STEP 2. Check: both numbers must be 0.
SELECT
  COALESCE(SUM(lead_number IS NULL OR lead_number = ''), 0) AS without_number,
  COUNT(lead_number) - COUNT(DISTINCT lead_number) AS duplicates
FROM `lead`;

-- STEP 3. Never allow the same number twice. The app relies on this when two
-- leads are added at the same moment. "Duplicate key name" means it is already there.
CREATE UNIQUE INDEX uq_lead_number ON `lead` (lead_number);

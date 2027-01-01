-- Adds lead_number to leads_view, which the leads list and its search read from.
-- Needs the lead_number column on `lead` (see backfill_lead_numbers.sql).
-- No data is changed, and it is safe to run again.
--
-- Afterwards run `prisma db pull` and `prisma generate`, and only then start the
-- new code: searching leads fails until Prisma knows the new column.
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

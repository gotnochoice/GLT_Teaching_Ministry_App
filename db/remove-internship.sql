-- Removes the internship feature from an EXISTING database (it is not part of a fresh install).
-- Run this AFTER the new site version is live: the old version still reads these tables.
-- It deletes: the two internship tables, the internship assessment (and any scores on it), and its two settings.
-- Safe to run more than once.
DROP TABLE IF EXISTS internship_logs;
DROP TABLE IF EXISTS internships;
DELETE FROM assessments WHERE kind = 'INTERNSHIP';            -- scores on it are removed with it
DELETE FROM settings WHERE key IN ('weight_internship', 'internship_hours_required');

-- Grades are now classwork + written and oral exam. Re-balance 50/30 (the old defaults) to 60/40,
-- but only if you never changed them yourself.
UPDATE settings SET value = CASE key WHEN 'weight_classwork' THEN '60' ELSE '40' END
WHERE key IN ('weight_classwork', 'weight_exam')
  AND (SELECT value FROM settings WHERE key = 'weight_classwork') = '50'
  AND (SELECT value FROM settings WHERE key = 'weight_exam') = '30';

select key, value from settings where key like 'weight%' order by key;

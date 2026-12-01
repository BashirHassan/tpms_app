-- Migration: 078_school_capture_help_contact.sql
-- Description: Who supervisors call for help with school data capture, shown on the
--              "How to record location" page. Each institution has its own contact, in
--              the settings of its school_data_capture feature row:
--                {"help_contact": {"name": "...", "phone": "..."}}
--              Sets the contact for FCETG only. Other settings are kept. Safe to re-run.
-- Created: December 1, 2026

UPDATE `institution_feature_toggles` ift
JOIN `feature_toggles` ft ON ft.id = ift.feature_toggle_id AND ft.feature_key = 'school_data_capture'
JOIN `institutions` i ON i.id = ift.institution_id AND i.code = 'FCETG'
SET ift.settings = JSON_SET(
  CASE WHEN JSON_VALID(ift.settings) THEN ift.settings ELSE '{}' END,
  '$.help_contact', JSON_OBJECT('name', 'Abubakar Lamido', 'phone', '08134119230')
);

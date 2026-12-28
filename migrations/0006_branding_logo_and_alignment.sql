-- 0006: Dynamic branding logo settings and per-field paragraph alignment
INSERT OR IGNORE INTO site_settings (key, value) VALUES
  ('logo_media_id', ''),
  ('logo_width', '40'),
  ('logo_height', '40'),
  ('logo_maintain_aspect', 'true'),
  ('logo_alt_text', 'Site logo'),
  ('favicon_media_id', '');

ALTER TABLE profile ADD COLUMN bio_intro_align TEXT NOT NULL DEFAULT 'left' CHECK (bio_intro_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE profile ADD COLUMN career_objective_align TEXT NOT NULL DEFAULT 'left' CHECK (career_objective_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE profile ADD COLUMN tagline_align TEXT NOT NULL DEFAULT 'left' CHECK (tagline_align IN ('left', 'center', 'right', 'justify'));

ALTER TABLE projects ADD COLUMN short_summary_align TEXT NOT NULL DEFAULT 'left' CHECK (short_summary_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE projects ADD COLUMN overview_align TEXT NOT NULL DEFAULT 'left' CHECK (overview_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE projects ADD COLUMN problem_statement_align TEXT NOT NULL DEFAULT 'left' CHECK (problem_statement_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE projects ADD COLUMN proposed_solution_align TEXT NOT NULL DEFAULT 'left' CHECK (proposed_solution_align IN ('left', 'center', 'right', 'justify'));

ALTER TABLE education ADD COLUMN description_align TEXT NOT NULL DEFAULT 'left' CHECK (description_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE experience ADD COLUMN description_align TEXT NOT NULL DEFAULT 'left' CHECK (description_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE research ADD COLUMN summary_align TEXT NOT NULL DEFAULT 'left' CHECK (summary_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE certifications ADD COLUMN description_align TEXT NOT NULL DEFAULT 'left' CHECK (description_align IN ('left', 'center', 'right', 'justify'));
ALTER TABLE achievements ADD COLUMN description_align TEXT NOT NULL DEFAULT 'left' CHECK (description_align IN ('left', 'center', 'right', 'justify'));

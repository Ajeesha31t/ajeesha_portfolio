-- Migration 0003: Additive enhancement for Project Cover & Gallery Images
ALTER TABLE project_media ADD COLUMN is_cover INTEGER NOT NULL DEFAULT 0;
ALTER TABLE project_media ADD COLUMN alt_text TEXT NOT NULL DEFAULT '';
ALTER TABLE project_media ADD COLUMN updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_project_media_cover ON project_media(project_id, is_cover);

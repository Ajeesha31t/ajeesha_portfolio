-- Add email delivery tracking columns to contact_messages
ALTER TABLE contact_messages ADD COLUMN email_status TEXT NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending', 'sent', 'failed'));
ALTER TABLE contact_messages ADD COLUMN email_provider_id TEXT NOT NULL DEFAULT '';
ALTER TABLE contact_messages ADD COLUMN email_error TEXT NOT NULL DEFAULT '';
ALTER TABLE contact_messages ADD COLUMN email_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contact_messages ADD COLUMN email_sent_at TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_contact_email_status ON contact_messages(email_status, created_at);

-- Job applications (careers form). Apply with: npx wrangler d1 migrations apply straitspartners-leads --remote
-- The CV itself is stored in Zoho WorkDrive; this table holds only what the daily digest email needs.
-- Rows are deleted 30 days after they have been included in a digest (data minimisation, DPDP Act 2023).
CREATE TABLE IF NOT EXISTS applications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  role          TEXT    NOT NULL,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL,
  phone         TEXT    NOT NULL,
  location      TEXT    NOT NULL,
  experience    TEXT    NOT NULL DEFAULT '',
  qualification TEXT    NOT NULL DEFAULT '',
  notice        TEXT    NOT NULL DEFAULT '',
  linkedin      TEXT    NOT NULL DEFAULT '',
  message       TEXT    NOT NULL DEFAULT '',
  cv_url        TEXT    NOT NULL,
  cover_url     TEXT    NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,          -- unix seconds
  digested      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS applications_digest ON applications (digested, created_at);

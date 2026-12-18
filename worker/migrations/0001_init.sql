-- Cloudflare D1 schema. Apply with: npx wrangler d1 migrations apply straitspartners-leads --remote
-- Holds ONLY what is needed to deliver a lead that Zoho CRM could not accept yet.
-- Rows are deleted on success. Dead rows are purged after 30 days by the cron job (data minimisation, DPDP Act 2023).

CREATE TABLE IF NOT EXISTS pending (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  kind          TEXT    NOT NULL CHECK (kind IN ('lead')),
  payload       TEXT    NOT NULL,          -- JSON of the validated submission
  attempts      INTEGER NOT NULL DEFAULT 0,
  last_error    TEXT,
  created_at    INTEGER NOT NULL,          -- unix seconds
  next_attempt  INTEGER NOT NULL,          -- unix seconds
  status        TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'dead')),
  alerted       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS pending_due ON pending (status, next_attempt);

-- Small key/value cache for the Zoho access token (it lives for about an hour).
CREATE TABLE IF NOT EXISTS kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  exp INTEGER NOT NULL
);

-- Fixed-window rate limit per hashed IP.
CREATE TABLE IF NOT EXISTS rate (
  ip_hash TEXT    NOT NULL,
  bucket  INTEGER NOT NULL,                -- window start (unix seconds / 600)
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, bucket)
);

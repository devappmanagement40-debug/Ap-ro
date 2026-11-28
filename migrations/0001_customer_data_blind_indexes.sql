-- Additive schema-only preparation for customer data encryption.
-- Do not run until explicitly approved for the shared Supabase database.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_blind_index text,
  ADD COLUMN IF NOT EXISTS phone_blind_index text;

CREATE INDEX IF NOT EXISTS users_email_blind_index_idx
  ON users (email_blind_index);

CREATE UNIQUE INDEX IF NOT EXISTS users_phone_blind_country_unique
  ON users (phone_blind_index, country)
  WHERE phone_blind_index IS NOT NULL;

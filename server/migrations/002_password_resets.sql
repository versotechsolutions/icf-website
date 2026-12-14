-- "Forgot password" links for admins. Only a hash of the link's token is stored, and each link works once.
CREATE TABLE admin_password_resets (
  token_hash text PRIMARY KEY,
  admin_id   uuid NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_password_resets_admin_idx ON admin_password_resets (admin_id);

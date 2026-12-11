-- ICF database schema.
-- Status and type columns use text + CHECK so values can be added later with a simple migration.

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------- Reference data

CREATE TABLE topics (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       text NOT NULL UNIQUE,
  name       text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE topic_subtopics (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  topic_id   integer NOT NULL REFERENCES topics (id) ON DELETE CASCADE,
  name       text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (topic_id, name)
);

CREATE TABLE countries (
  code      text PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
  name      text NOT NULL UNIQUE,
  slug      text NOT NULL UNIQUE,
  continent text NOT NULL CHECK (continent IN ('Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'))
);

CREATE TABLE registration_categories (
  id                    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name                  text NOT NULL UNIQUE,
  is_presenting         boolean NOT NULL DEFAULT false, -- presenters must give a paper title
  default_pre_enrolment numeric(10, 2) NOT NULL CHECK (default_pre_enrolment >= 0),
  default_standard      numeric(10, 2) NOT NULL CHECK (default_standard >= 0),
  sort_order            integer NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- Admin users

CREATE TABLE admin_users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_users_email_key ON admin_users (lower(email));

-- Only a hash of the session token is stored, so a database leak does not expose live sessions.
CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  admin_id   uuid NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_sessions_admin_idx ON admin_sessions (admin_id);

-- ---------------------------------------------------------------- Conferences

CREATE TABLE conferences (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                text NOT NULL UNIQUE,
  acronym             text NOT NULL,
  title               text NOT NULL,
  topic_id            integer NOT NULL REFERENCES topics (id),
  event_type          text NOT NULL DEFAULT 'Conference' CHECK (event_type IN ('Conference', 'Seminar', 'Workshop', 'Symposium')),
  mode                text NOT NULL DEFAULT 'In person' CHECK (mode IN ('In person', 'Hybrid', 'Online')),
  country_code        text NOT NULL REFERENCES countries (code),
  city                text NOT NULL,
  state               text,
  venue_name          text,
  venue_address       text,
  venue_map_url       text,
  venue_status        text NOT NULL DEFAULT 'Tentative' CHECK (venue_status IN ('Tentative', 'Confirmed')),
  start_date          date NOT NULL,
  end_date            date NOT NULL,
  start_time          text NOT NULL DEFAULT '09:00' CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  timezone            text NOT NULL DEFAULT 'Asia/Kolkata',
  about_title         text NOT NULL DEFAULT 'About the conference',
  description         text NOT NULL,
  early_deadline      date, -- last day of the pre-enrolment fee
  final_deadline      date, -- last day of the standard fee
  submission_deadline date,
  tags                text[] NOT NULL DEFAULT '{}',
  status              text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Pending', 'Published', 'Completed')),
  is_featured         boolean NOT NULL DEFAULT false,
  is_sample           boolean NOT NULL DEFAULT false, -- demonstration record, labelled "Sample" on the website
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conferences_dates_check CHECK (end_date >= start_date),
  CONSTRAINT conferences_deadlines_check CHECK (
    early_deadline <= start_date AND final_deadline <= start_date
    AND submission_deadline <= start_date AND early_deadline <= final_deadline
  )
);
CREATE UNIQUE INDEX conferences_acronym_key ON conferences (lower(acronym));
CREATE UNIQUE INDEX conferences_title_start_key ON conferences (lower(title), start_date);
CREATE INDEX conferences_listing_idx ON conferences (status, start_date);
CREATE INDEX conferences_topic_idx ON conferences (topic_id);
CREATE INDEX conferences_country_idx ON conferences (country_code);

CREATE TABLE conference_fees (
  conference_id uuid NOT NULL REFERENCES conferences (id) ON DELETE CASCADE,
  category_id   integer NOT NULL REFERENCES registration_categories (id),
  pre_enrolment numeric(10, 2) NOT NULL CHECK (pre_enrolment >= 0),
  standard      numeric(10, 2) NOT NULL CHECK (standard >= 0),
  PRIMARY KEY (conference_id, category_id)
);

-- Page sections that are not columns of the conference itself (the description and venue are).
-- The shape of `content` for each section is enforced by the API (src/validation/content.ts).
CREATE TABLE conference_content (
  conference_id uuid NOT NULL REFERENCES conferences (id) ON DELETE CASCADE,
  section       text NOT NULL CHECK (section IN ('highlights', 'programme', 'seo')),
  content       jsonb NOT NULL,
  status        text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Published')),
  updated_by    uuid REFERENCES admin_users (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conference_id, section)
);

-- ---------------------------------------------------------------- Participants and registrations

-- One email may belong to several people (for example a department office registering its staff),
-- so a participant is identified by email and name together.
CREATE TABLE participants (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name    text NOT NULL,
  email        text NOT NULL,
  phone_code   text,
  phone        text NOT NULL,
  country_code text NOT NULL REFERENCES countries (code),
  institution  text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX participants_email_name_key ON participants (lower(email), lower(full_name));

CREATE SEQUENCE registration_reference_seq START 1001;

CREATE TABLE registrations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference      text NOT NULL UNIQUE DEFAULT 'ICF-R-' || nextval('registration_reference_seq'),
  conference_id  uuid NOT NULL REFERENCES conferences (id) ON DELETE RESTRICT,
  participant_id uuid NOT NULL REFERENCES participants (id) ON DELETE RESTRICT,
  category_id    integer NOT NULL REFERENCES registration_categories (id),
  fee_period     text NOT NULL CHECK (fee_period IN ('Pre-enrolment', 'Standard')),
  amount         numeric(10, 2) NOT NULL CHECK (amount >= 0), -- fee at the time of registration
  currency       text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  paper_title    text,
  co_authors     smallint NOT NULL DEFAULT 0 CHECK (co_authors BETWEEN 0 AND 4),
  status         text NOT NULL DEFAULT 'Awaiting payment' CHECK (status IN ('Awaiting payment', 'Confirmed', 'Cancelled')),
  consent_at     timestamptz NOT NULL DEFAULT now(),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
-- Stops double submissions, while still allowing one author to register several papers.
CREATE UNIQUE INDEX registrations_active_key
  ON registrations (conference_id, participant_id, category_id, lower(coalesce(paper_title, '')))
  WHERE status <> 'Cancelled';
CREATE INDEX registrations_participant_idx ON registrations (participant_id);
CREATE INDEX registrations_status_idx ON registrations (status, created_at DESC);
CREATE INDEX registrations_created_idx ON registrations (created_at DESC);

-- ---------------------------------------------------------------- Payments (bank transfer, managed by an admin)

CREATE SEQUENCE payment_reference_seq START 1001;

CREATE TABLE payments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference       text NOT NULL UNIQUE DEFAULT 'ICF-P-' || nextval('payment_reference_seq'),
  registration_id uuid NOT NULL REFERENCES registrations (id) ON DELETE RESTRICT,
  method          text NOT NULL DEFAULT 'Bank transfer' CHECK (method IN ('Bank transfer')),
  amount          numeric(10, 2) NOT NULL CHECK (amount >= 0),
  currency        text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  status          text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Successful', 'Failed', 'Refunded')),
  bank_reference  text, -- transaction number from the bank statement
  received_on     date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_registration_idx ON payments (registration_id);
CREATE INDEX payments_status_idx ON payments (status, created_at DESC);

-- Who changed a payment status, when and why.
CREATE TABLE payment_status_history (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_id  uuid NOT NULL REFERENCES payments (id) ON DELETE CASCADE,
  from_status text NOT NULL,
  to_status   text NOT NULL,
  note        text,
  changed_by  uuid REFERENCES admin_users (id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_status_history_payment_idx ON payment_status_history (payment_id, created_at);

-- ---------------------------------------------------------------- Email notifications

CREATE TABLE email_templates (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  trigger     text NOT NULL,
  subject     text NOT NULL,
  body        text NOT NULL,
  is_enabled  boolean NOT NULL DEFAULT true,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_notifications (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  template_id     text REFERENCES email_templates (id) ON DELETE SET NULL,
  registration_id uuid REFERENCES registrations (id) ON DELETE SET NULL,
  recipient       text NOT NULL,
  subject         text NOT NULL,
  body            text NOT NULL,
  status          text NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'Sent', 'Failed')),
  error           text,
  sent_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_notifications_created_idx ON email_notifications (created_at DESC);
CREATE INDEX email_notifications_registration_idx ON email_notifications (registration_id);

-- ---------------------------------------------------------------- updated_at triggers

CREATE TRIGGER admin_users_updated_at BEFORE UPDATE ON admin_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER conferences_updated_at BEFORE UPDATE ON conferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER conference_content_updated_at BEFORE UPDATE ON conference_content FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER participants_updated_at BEFORE UPDATE ON participants FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER registrations_updated_at BEFORE UPDATE ON registrations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER email_templates_updated_at BEFORE UPDATE ON email_templates FOR EACH ROW EXECUTE FUNCTION set_updated_at();

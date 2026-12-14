// Generated from schema.sql — kept in code so the schema ships with the build.
export const SCHEMA_SQL = `-- ANLM NEXUS relational schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY,
  name text NOT NULL,
  short_name text NOT NULL,
  logo_url text,
  email text,
  phone text,
  website text,
  address text,
  country text NOT NULL DEFAULT 'Rwanda',
  timezone text NOT NULL DEFAULT 'Africa/Kigali',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS branches (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  address text,
  phone text,
  email text,
  is_active boolean NOT NULL DEFAULT true,
  timezone text NOT NULL DEFAULT 'Africa/Kigali',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS branches_org_code_key ON branches (organization_id, code);
CREATE INDEX IF NOT EXISTS branches_org_name_idx ON branches (organization_id, name);

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  scope text NOT NULL,
  permissions text[] NOT NULL DEFAULT '{}',
  is_system boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS roles_org_key_key ON roles (organization_id, key);

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  role_id text NOT NULL REFERENCES roles(id),
  branch_ids text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  permission_overrides text[],
  last_login_at timestamptz,
  password_changed_at timestamptz,
  avatar_file_name text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);
CREATE INDEX IF NOT EXISTS users_org_active_idx ON users (organization_id, is_active);
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role_id);
CREATE INDEX IF NOT EXISTS users_branch_ids_idx ON users USING gin (branch_ids);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  replaced_by text REFERENCES sessions(id) ON DELETE SET NULL,
  ip text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_hash_key ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS sessions_user_revoked_idx ON sessions (user_id, revoked_at);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY,
  organization_id text REFERENCES organizations(id) ON DELETE SET NULL,
  actor_id text REFERENCES users(id) ON DELETE SET NULL,
  actor_name text,
  actor_email text,
  action text NOT NULL,
  entity_type text,
  entity_id text,
  branch_id text REFERENCES branches(id) ON DELETE SET NULL,
  ip text,
  user_agent text,
  reason text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs (action, created_at DESC);

CREATE TABLE IF NOT EXISTS system_settings (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb,
  updated_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS system_settings_org_key_key ON system_settings (organization_id, key);

CREATE TABLE IF NOT EXISTS developer_profiles (
  id text PRIMARY KEY,
  key text NOT NULL DEFAULT 'primary',
  name text NOT NULL,
  role text NOT NULL,
  company text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  email text NOT NULL,
  phone text NOT NULL,
  whatsapp text NOT NULL,
  location text,
  website text,
  team jsonb NOT NULL DEFAULT '[]',
  portfolio jsonb NOT NULL DEFAULT '[]',
  service_groups jsonb NOT NULL DEFAULT '[]',
  process text[] NOT NULL DEFAULT '{}',
  why_us text[] NOT NULL DEFAULT '{}',
  whatsapp_numbers text[] NOT NULL DEFAULT '{}',
  additional_phones text[] NOT NULL DEFAULT '{}',
  additional_emails text[] NOT NULL DEFAULT '{}',
  avatar_file_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS developer_profiles_key_key ON developer_profiles (key);

CREATE TABLE IF NOT EXISTS children (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  school_id text,
  class_name text,
  academic_year text,
  official_id text NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  other_names text,
  sex text NOT NULL,
  date_of_birth timestamptz NOT NULL,
  estimated_birth_date boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  registration_date timestamptz NOT NULL DEFAULT now(),
  district text,
  sector text,
  cell text,
  village text,
  address text,
  health_notes text,
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  archived_by text REFERENCES users(id) ON DELETE SET NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS children_org_official_id_key ON children (organization_id, official_id);
CREATE INDEX IF NOT EXISTS children_scope_idx ON children (organization_id, branch_id, is_archived, status);
CREATE INDEX IF NOT EXISTS children_name_idx ON children (organization_id, last_name, first_name);

CREATE TABLE IF NOT EXISTS guardians (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  name text NOT NULL,
  relationship text NOT NULL,
  phone text NOT NULL,
  alt_phone text,
  email text,
  national_id text,
  occupation text,
  address text,
  is_primary boolean NOT NULL DEFAULT false,
  notes text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guardians_child_idx ON guardians (child_id, is_primary DESC, created_at);
CREATE INDEX IF NOT EXISTS guardians_org_name_idx ON guardians (organization_id, name);
CREATE INDEX IF NOT EXISTS guardians_org_phone_idx ON guardians (organization_id, phone);

CREATE TABLE IF NOT EXISTS child_history (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  description text,
  reason text,
  changes jsonb NOT NULL DEFAULT '[]',
  actor_id text REFERENCES users(id) ON DELETE SET NULL,
  actor_name text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS child_history_child_idx ON child_history (child_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS sponsors (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'individual',
  status text NOT NULL DEFAULT 'active',
  contact_person text,
  email text,
  phone text,
  country text NOT NULL DEFAULT 'Rwanda',
  city text,
  address text,
  notes text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sponsors_branch_name_idx ON sponsors (organization_id, branch_id, name);
CREATE INDEX IF NOT EXISTS sponsors_branch_status_idx ON sponsors (organization_id, branch_id, status);

CREATE TABLE IF NOT EXISTS sponsorships (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  sponsor_id text NOT NULL REFERENCES sponsors(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  start_date timestamptz NOT NULL,
  end_date timestamptz,
  reference text,
  notes text,
  ended_reason text,
  ended_by text REFERENCES users(id) ON DELETE SET NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sponsorships_org_status_idx ON sponsorships (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS sponsorships_org_sponsor_status_idx ON sponsorships (organization_id, sponsor_id, status);
CREATE INDEX IF NOT EXISTS sponsorships_org_branch_status_idx ON sponsorships (organization_id, branch_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS sponsorships_active_child_key ON sponsorships (child_id) WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS sponsorships_reference_key ON sponsorships (organization_id, reference) WHERE reference IS NOT NULL;

CREATE TABLE IF NOT EXISTS workers (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  employee_code text NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  phone text,
  email text,
  job_title text NOT NULL,
  employment_type text NOT NULL DEFAULT 'full_time',
  status text NOT NULL DEFAULT 'active',
  start_date timestamptz,
  notes text,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS workers_org_code_key ON workers (organization_id, employee_code);
CREATE INDEX IF NOT EXISTS workers_org_branch_status_idx ON workers (organization_id, branch_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS workers_user_key ON workers (user_id) WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS assignments (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  worker_id text NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by text REFERENCES users(id) ON DELETE SET NULL,
  assigned_by_name text,
  ended_at timestamptz,
  ended_by text REFERENCES users(id) ON DELETE SET NULL,
  ended_by_name text,
  ended_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS assignments_active_pair_key ON assignments (worker_id, child_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS assignments_org_child_status_idx ON assignments (organization_id, child_id, status);
CREATE INDEX IF NOT EXISTS assignments_org_worker_status_idx ON assignments (organization_id, worker_id, status);
CREATE INDEX IF NOT EXISTS assignments_org_branch_status_idx ON assignments (organization_id, branch_id, status, assigned_at DESC);

CREATE TABLE IF NOT EXISTS schools (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  type text NOT NULL,
  location text,
  sector text,
  phone text,
  email text,
  contact_person text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS schools_org_code_key ON schools (organization_id, code);
CREATE INDEX IF NOT EXISTS schools_org_branch_active_idx ON schools (organization_id, branch_id, is_active);
CREATE INDEX IF NOT EXISTS schools_org_name_idx ON schools (organization_id, name);

CREATE TABLE IF NOT EXISTS academic_records (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  school_id text NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  term text NOT NULL,
  class_name text NOT NULL,
  subjects jsonb NOT NULL DEFAULT '[]',
  average double precision NOT NULL,
  grade text NOT NULL,
  teacher_comment text,
  recorded_by text REFERENCES users(id) ON DELETE SET NULL,
  recorded_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS academic_records_child_term_key ON academic_records (child_id, academic_year, term);
CREATE INDEX IF NOT EXISTS academic_records_school_term_idx ON academic_records (organization_id, school_id, academic_year, term);
CREATE INDEX IF NOT EXISTS academic_records_branch_term_idx ON academic_records (organization_id, branch_id, academic_year, term);
CREATE INDEX IF NOT EXISTS academic_records_org_child_idx ON academic_records (organization_id, child_id, created_at DESC);

CREATE TABLE IF NOT EXISTS events (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL,
  date timestamptz NOT NULL,
  start_time text,
  end_time text,
  location text,
  notes text,
  status text NOT NULL DEFAULT 'scheduled',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_org_branch_date_idx ON events (organization_id, branch_id, date DESC);
CREATE INDEX IF NOT EXISTS events_org_date_type_idx ON events (organization_id, date DESC, type);

CREATE TABLE IF NOT EXISTS attendance (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  status text NOT NULL,
  check_in_at timestamptz NOT NULL DEFAULT now(),
  recorded_by text REFERENCES users(id) ON DELETE SET NULL,
  recorded_by_name text,
  method text NOT NULL DEFAULT 'id_lookup',
  client_uuid text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_event_child_key ON attendance (event_id, child_id);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_client_uuid_key ON attendance (organization_id, client_uuid) WHERE client_uuid IS NOT NULL;
CREATE INDEX IF NOT EXISTS attendance_org_child_date_idx ON attendance (organization_id, child_id, check_in_at DESC);
CREATE INDEX IF NOT EXISTS attendance_org_event_status_idx ON attendance (organization_id, event_id, status);

CREATE TABLE IF NOT EXISTS documents (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  child_id text NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  academic_record_id text REFERENCES academic_records(id) ON DELETE SET NULL,
  category text NOT NULL,
  title text NOT NULL,
  original_name text NOT NULL,
  stored_name text NOT NULL,
  mime_type text NOT NULL,
  size integer NOT NULL DEFAULT 0,
  storage text NOT NULL DEFAULT 'local',
  uploaded_by text REFERENCES users(id) ON DELETE SET NULL,
  uploaded_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_org_child_idx ON documents (organization_id, child_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_submissions (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id text REFERENCES branches(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  params jsonb NOT NULL DEFAULT '{}',
  requested_by text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by_name text,
  submitted_at timestamptz,
  reviewed_by text REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_name text,
  reviewed_at timestamptz,
  review_note text,
  history jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS report_submissions_org_status_idx ON report_submissions (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS report_submissions_org_user_idx ON report_submissions (organization_id, requested_by, created_at DESC);
CREATE INDEX IF NOT EXISTS report_submissions_org_branch_status_idx ON report_submissions (organization_id, branch_id, status);
`;

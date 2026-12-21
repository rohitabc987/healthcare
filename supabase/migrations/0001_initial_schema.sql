-- ============================================================================
-- Migration 0001: Initial Multi-Tenant Healthcare Platform Schema
-- Target: PostgreSQL 15+ (Supabase compatible)
-- ============================================================================

create extension if not exists "pgcrypto";

-- Enums
create type user_role_type as enum (
  'super_admin',
  'clinic_owner',
  'doctor',
  'receptionist',
  'patient'
);

create type clinic_status_type as enum ('pending', 'active', 'suspended', 'deactivated');
create type onboarding_state_type as enum ('pending_confirmation', 'confirmed', 'declined');
create type consent_channel_type as enum ('whatsapp', 'sms', 'email', 'data_processing');
create type consent_status_type as enum ('granted', 'withdrawn', 'pending');
create type appointment_type_enum as enum ('consultation', 'follow_up', 'teleconsult', 'procedure');
create type appointment_status_enum as enum ('requested', 'confirmed', 'completed', 'cancelled', 'no_show');
create type followup_status_enum as enum (
  'upcoming',
  'reminder_sent',
  'patient_responded',
  'appointment_booked',
  'completed',
  'overdue',
  'cancelled'
);
create type reminder_status_enum as enum (
  'scheduled',
  'sent',
  'skipped_no_consent',
  'failed',
  'cancelled'
);
create type message_direction_enum as enum ('inbound', 'outbound');
create type message_delivery_status_enum as enum (
  'queued',
  'sent',
  'delivered',
  'read',
  'failed',
  'received'
);
create type lab_order_status_enum as enum (
  'requested',
  'confirmed',
  'sample_collection_scheduled',
  'sample_collected',
  'processing',
  'report_ready',
  'cancelled'
);
create type medicine_order_status_enum as enum (
  'requested',
  'prescription_verification_pending',
  'accepted',
  'rejected',
  'payment_pending',
  'confirmed',
  'dispatched',
  'delivered',
  'cancelled'
);
create type partner_approval_status_enum as enum ('pending', 'approved', 'suspended');

-- Updated-at trigger helper
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. users (linked 1:1 with auth.users in Supabase)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  phone text,
  password_hash text, -- Optional; null when delegated to Supabase Auth
  is_active boolean not null default true,
  is_demo boolean not null default false,
  last_login_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. clinics
create table if not exists clinics (
  id uuid primary key default gen_random_uuid(),
  clinic_code text not null unique,
  name text not null,
  city text not null,
  state text not null default 'Uttar Pradesh',
  address text not null,
  phone text not null,
  email text not null,
  specialization text not null default 'General Medicine',
  status clinic_status_type not null default 'pending',
  whatsapp_phone_number_id text, -- Supports dedicated per-clinic numbers later
  reminder_hours_before integer not null default 24 check (reminder_hours_before between 1 and 168),
  slot_duration_minutes integer not null default 15 check (slot_duration_minutes between 5 and 120),
  allow_overlapping_appointments boolean not null default false,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_clinics_status on clinics(status);
create index if not exists idx_clinics_city on clinics(city);

-- 3. user_roles
create table if not exists user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  role user_role_type not null,
  clinic_id uuid references clinics(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_role_clinic check (
    (role = 'super_admin' and clinic_id is null) or (role <> 'super_admin')
  )
);
create unique index if not exists uq_user_role_clinic
  on user_roles(user_id, role, coalesce(clinic_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- 4. clinic_staff
create table if not exists clinic_staff (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  staff_role user_role_type not null check (staff_role in ('clinic_owner', 'doctor', 'receptionist')),
  title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(clinic_id, user_id)
);
create index if not exists idx_clinic_staff_user on clinic_staff(user_id);

-- 5. doctors
create table if not exists doctors (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  full_name text not null,
  registration_number text,
  specialization text not null,
  qualification text,
  consultation_fee_inr integer not null default 500 check (consultation_fee_inr >= 0),
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_doctors_clinic on doctors(clinic_id);

-- 6. patients (identity table; clinical access strictly scoped via clinic_patients)
create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  full_name text not null,
  phone text not null,
  age integer check (age between 0 and 130),
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  email text,
  city text,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_patients_phone on patients(phone);

-- 7. clinic_patients (prevents automatic cross-clinic merging)
create table if not exists clinic_patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  clinic_patient_code text not null,
  registered_via text not null default 'manual' check (registered_via in ('manual', 'whatsapp_qr', 'portal')),
  onboarding_state onboarding_state_type not null default 'confirmed',
  last_visit_at timestamptz,
  administrative_notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(clinic_id, patient_id),
  unique(clinic_id, clinic_patient_code)
);
create index if not exists idx_clinic_patients_clinic on clinic_patients(clinic_id);
create index if not exists idx_clinic_patients_patient on clinic_patients(patient_id);

-- 8. patient_consents (per clinic + channel; supports DPDP consent withdrawal)
create table if not exists patient_consents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  channel consent_channel_type not null,
  status consent_status_type not null default 'pending',
  consent_version text not null default '1.0-draft',
  source text not null default 'clinic_registration',
  granted_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(clinic_id, patient_id, channel)
);
create index if not exists idx_patient_consents_lookup on patient_consents(clinic_id, patient_id, channel);

-- 9. conversations
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  whatsapp_phone text not null,
  last_message_preview text not null default '',
  last_message_at timestamptz not null default now(),
  last_inbound_at timestamptz,
  unread_count integer not null default 0 check (unread_count >= 0),
  status text not null default 'open' check (status in ('open', 'resolved', 'pending_clinic_confirm')),
  internal_notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(clinic_id, patient_id)
);
create index if not exists idx_conversations_clinic_time on conversations(clinic_id, last_message_at desc);

-- 10. messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  wa_message_id text unique,
  direction message_direction_enum not null,
  sender_type text not null check (sender_type in ('patient', 'staff', 'system', 'demo')),
  sender_user_id uuid references users(id) on delete set null,
  recipient_phone_number_id text,
  message_type text not null default 'text' check (message_type in ('text', 'template', 'interactive', 'image', 'document')),
  template_name text,
  body text not null,
  delivery_status message_delivery_status_enum not null default 'queued',
  failure_reason text,
  is_demo boolean not null default false,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_messages_conversation on messages(conversation_id, sent_at asc);
create index if not exists idx_messages_clinic on messages(clinic_id, sent_at desc);

-- 11. webhook_events (idempotent storage for Meta webhook deliveries)
create table if not exists webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'meta_whatsapp',
  event_key text not null unique,
  event_type text not null,
  signature_valid boolean not null default false,
  payload_redacted jsonb not null default '{}'::jsonb,
  processing_status text not null default 'accepted'
    check (processing_status in ('accepted', 'processed', 'duplicate', 'failed')),
  error_message text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists idx_webhook_events_received on webhook_events(received_at desc);

-- 12. appointments
create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid not null references doctors(id) on delete restrict,
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  appointment_type appointment_type_enum not null default 'consultation',
  status appointment_status_enum not null default 'confirmed',
  notes text,
  cancellation_reason text,
  created_by uuid references users(id) on delete set null,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists idx_appointments_clinic_date on appointments(clinic_id, appointment_date);
create index if not exists idx_appointments_doctor_date on appointments(doctor_id, appointment_date);

-- 13. doctor_availability
create table if not exists doctor_availability (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  doctor_id uuid not null references doctors(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_duration_minutes integer not null default 15 check (slot_duration_minutes between 5 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

-- 14. followups (clinical_note restricted from receptionists in service layer & RLS)
create table if not exists followups (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid not null references doctors(id) on delete restrict,
  appointment_id uuid references appointments(id) on delete set null,
  followup_date date not null,
  reason_summary text not null,
  clinical_note text, -- sensitive: hidden from receptionist role
  status followup_status_enum not null default 'upcoming',
  patient_response text,
  booked_appointment_id uuid references appointments(id) on delete set null,
  created_by uuid references users(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_followups_clinic_date on followups(clinic_id, followup_date);

-- 15. followup_reminders
create table if not exists followup_reminders (
  id uuid primary key default gen_random_uuid(),
  followup_id uuid not null references followups(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  scheduled_for timestamptz not null,
  channel consent_channel_type not null default 'whatsapp',
  template_name text not null default 'followup_reminder',
  status reminder_status_enum not null default 'scheduled',
  sent_at timestamptz,
  message_id uuid references messages(id) on delete set null,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_followup_reminders_due on followup_reminders(status, scheduled_for);

-- 16. laboratories
create table if not exists laboratories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text not null,
  phone text not null,
  email text not null,
  accreditation text,
  license_number text not null,
  service_areas text[] not null default '{}',
  approval_status partner_approval_status_enum not null default 'pending',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 17. lab_tests
create table if not exists lab_tests (
  id uuid primary key default gen_random_uuid(),
  laboratory_id uuid not null references laboratories(id) on delete cascade,
  code text not null,
  name text not null,
  category text not null,
  sample_type text not null,
  price_inr integer not null check (price_inr >= 0),
  turnaround_hours integer not null default 24,
  home_collection_available boolean not null default true,
  requires_authorization boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(laboratory_id, code)
);

-- 18. lab_orders
create table if not exists lab_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid references doctors(id) on delete set null,
  laboratory_id uuid not null references laboratories(id) on delete restrict,
  collection_type text not null check (collection_type in ('home_collection', 'lab_visit')),
  preferred_date date not null,
  status lab_order_status_enum not null default 'requested',
  total_amount_inr integer not null default 0,
  report_file_path text, -- Private Supabase Storage path (never sent raw over WhatsApp)
  clinical_authorization_confirmed boolean not null default false,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_lab_orders_clinic on lab_orders(clinic_id, created_at desc);

-- 19. lab_order_items
create table if not exists lab_order_items (
  id uuid primary key default gen_random_uuid(),
  lab_order_id uuid not null references lab_orders(id) on delete cascade,
  lab_test_id uuid not null references lab_tests(id) on delete restrict,
  test_name_snapshot text not null,
  price_inr integer not null check (price_inr >= 0)
);

-- 20. pharmacies
create table if not exists pharmacies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text not null,
  phone text not null,
  email text not null,
  drug_license_number text not null,
  approval_status partner_approval_status_enum not null default 'pending',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 21. prescriptions (sensitive clinical document; restricted from receptionists)
create table if not exists prescriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid not null references doctors(id) on delete restrict,
  appointment_id uuid references appointments(id) on delete set null,
  file_path text, -- Private storage bucket object path
  summary_notes text,
  verified_by_doctor boolean not null default false,
  issued_at timestamptz not null default now(),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 22. medicine_orders
create table if not exists medicine_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  pharmacy_id uuid not null references pharmacies(id) on delete restrict,
  prescription_id uuid references prescriptions(id) on delete set null,
  status medicine_order_status_enum not null default 'prescription_verification_pending',
  quoted_amount_inr integer,
  patient_approved_at timestamptz,
  rejection_reason text,
  delivery_address text,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_medicine_orders_clinic on medicine_orders(clinic_id, created_at desc);

-- 23. medicine_order_items
create table if not exists medicine_order_items (
  id uuid primary key default gen_random_uuid(),
  medicine_order_id uuid not null references medicine_orders(id) on delete cascade,
  medicine_name text not null,
  dosage_instruction text,
  quantity integer not null check (quantity > 0),
  unit_price_inr integer
);

-- 24. notifications
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid references clinics(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'info',
  is_read boolean not null default false,
  link_url text,
  created_at timestamptz not null default now()
);

-- 25. audit_logs
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references users(id) on delete set null,
  actor_role text,
  clinic_id uuid references clinics(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_clinic on audit_logs(clinic_id, created_at desc);
create index if not exists idx_audit_logs_action on audit_logs(action, created_at desc);

-- 26. subscription_plans
create table if not exists subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  monthly_price_inr integer not null check (monthly_price_inr >= 0),
  max_doctors integer not null default 2,
  max_staff integer not null default 5,
  monthly_wa_quota integer not null default 1000,
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 27. clinic_subscriptions
create table if not exists clinic_subscriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade unique,
  plan_id uuid not null references subscription_plans(id) on delete restrict,
  status text not null default 'trial' check (status in ('trial', 'active', 'past_due', 'cancelled')),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 28. support_tickets (Super Admin operations)
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid references clinics(id) on delete set null,
  created_by uuid references users(id) on delete set null,
  subject text not null,
  message text not null,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 29. contact_inquiries (Public website contact form)
create table if not exists contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  clinic_name text,
  city text,
  phone text not null,
  email text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now()
);

-- Attach updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'users','clinics','user_roles','clinic_staff','doctors','patients',
    'clinic_patients','patient_consents','conversations','messages',
    'appointments','doctor_availability','followups','followup_reminders',
    'laboratories','lab_tests','lab_orders','pharmacies','prescriptions',
    'medicine_orders','subscription_plans','clinic_subscriptions','support_tickets'
  ]
  loop
    execute format(
      'drop trigger if exists trg_%I_updated_at on %I; create trigger trg_%I_updated_at before update on %I for each row execute function set_updated_at();',
      tbl, tbl, tbl, tbl
    );
  end loop;
end $$;

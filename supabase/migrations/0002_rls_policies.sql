-- ============================================================================
-- Migration 0002: Supabase Row-Level Security (RLS) Policies
-- Strictly enforces multi-tenant clinic isolation and role segregation.
-- ============================================================================

create or replace function is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from user_roles
    where user_id = auth.uid() and role = 'super_admin'
  );
$$;

create or replace function is_member_of_clinic(target_clinic uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from clinic_staff
    where user_id = auth.uid()
      and clinic_id = target_clinic
      and is_active = true
  ) or is_super_admin();
$$;

create or replace function has_clinic_role(target_clinic uuid, allowed_roles user_role_type[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from clinic_staff
    where user_id = auth.uid()
      and clinic_id = target_clinic
      and is_active = true
      and staff_role = any(allowed_roles)
  ) or is_super_admin();
$$;

-- Enable RLS across all tenant-bearing and sensitive tables
alter table users enable row level security;
alter table user_roles enable row level security;
alter table clinics enable row level security;
alter table clinic_staff enable row level security;
alter table doctors enable row level security;
alter table patients enable row level security;
alter table clinic_patients enable row level security;
alter table patient_consents enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table webhook_events enable row level security;
alter table appointments enable row level security;
alter table doctor_availability enable row level security;
alter table followups enable row level security;
alter table followup_reminders enable row level security;
alter table laboratories enable row level security;
alter table lab_tests enable row level security;
alter table lab_orders enable row level security;
alter table lab_order_items enable row level security;
alter table pharmacies enable row level security;
alter table prescriptions enable row level security;
alter table medicine_orders enable row level security;
alter table medicine_order_items enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;
alter table subscription_plans enable row level security;
alter table clinic_subscriptions enable row level security;
alter table support_tickets enable row level security;
alter table contact_inquiries enable row level security;

-- users
create policy users_select_self_or_admin on users
  for select using (id = auth.uid() or is_super_admin());
create policy users_update_self_or_admin on users
  for update using (id = auth.uid() or is_super_admin());

-- user_roles (admin or self read)
create policy user_roles_read on user_roles
  for select using (user_id = auth.uid() or is_super_admin());
create policy user_roles_admin_write on user_roles
  for all using (is_super_admin()) with check (is_super_admin());

-- clinics
create policy clinics_read_member on clinics
  for select using (is_member_of_clinic(id));
create policy clinics_update_owner_or_admin on clinics
  for update using (has_clinic_role(id, array['clinic_owner']::user_role_type[]));
create policy clinics_admin_all on clinics
  for all using (is_super_admin()) with check (is_super_admin());

-- clinic_staff
create policy clinic_staff_read on clinic_staff
  for select using (is_member_of_clinic(clinic_id));
create policy clinic_staff_manage on clinic_staff
  for all using (has_clinic_role(clinic_id, array['clinic_owner']::user_role_type[]))
  with check (has_clinic_role(clinic_id, array['clinic_owner']::user_role_type[]));

-- doctors
create policy doctors_read on doctors
  for select using (is_member_of_clinic(clinic_id));
create policy doctors_manage on doctors
  for all using (has_clinic_role(clinic_id, array['clinic_owner']::user_role_type[]))
  with check (has_clinic_role(clinic_id, array['clinic_owner']::user_role_type[]));

-- patients: visible only if linked to one of the user's clinics, or self, or super_admin
create policy patients_read_scoped on patients
  for select using (
    user_id = auth.uid()
    or is_super_admin()
    or exists (
      select 1 from clinic_patients cp
      where cp.patient_id = patients.id and is_member_of_clinic(cp.clinic_id)
    )
  );
create policy patients_insert_auth on patients
  for insert with check (auth.uid() is not null);
create policy patients_update_scoped on patients
  for update using (
    is_super_admin()
    or exists (
      select 1 from clinic_patients cp
      where cp.patient_id = patients.id and is_member_of_clinic(cp.clinic_id)
    )
  );

-- clinic_patients
create policy clinic_patients_all on clinic_patients
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));

-- patient_consents
create policy patient_consents_all on patient_consents
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));

-- conversations & messages (enable Realtime on these tables)
create policy conversations_all on conversations
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));

create policy messages_all on messages
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));

-- webhook_events: super_admin only (writes performed by server service role)
create policy webhook_events_admin_read on webhook_events
  for select using (is_super_admin());

-- appointments & availability
create policy appointments_all on appointments
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));
create policy doctor_availability_read on doctor_availability
  for select using (is_member_of_clinic(clinic_id));
create policy doctor_availability_manage on doctor_availability
  for all using (has_clinic_role(clinic_id, array['clinic_owner', 'doctor']::user_role_type[]))
  with check (has_clinic_role(clinic_id, array['clinic_owner', 'doctor']::user_role_type[]));

-- followups & reminders
create policy followups_all on followups
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));
create policy followup_reminders_all on followup_reminders
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));

-- prescriptions: strictly restricted to doctors, clinic owners, and super_admin (NOT receptionists)
create policy prescriptions_clinical_only on prescriptions
  for all using (has_clinic_role(clinic_id, array['clinic_owner', 'doctor']::user_role_type[]))
  with check (has_clinic_role(clinic_id, array['clinic_owner', 'doctor']::user_role_type[]));

-- labs & pharmacies: approved catalog readable by authenticated users; managed by super_admin
create policy laboratories_read on laboratories
  for select using (approval_status = 'approved' or is_super_admin());
create policy laboratories_admin on laboratories
  for all using (is_super_admin()) with check (is_super_admin());

create policy lab_tests_read on lab_tests
  for select using (is_active = true or is_super_admin());
create policy lab_tests_admin on lab_tests
  for all using (is_super_admin()) with check (is_super_admin());

create policy lab_orders_all on lab_orders
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));
create policy lab_order_items_all on lab_order_items
  for all using (
    exists (
      select 1 from lab_orders lo where lo.id = lab_order_items.lab_order_id and is_member_of_clinic(lo.clinic_id)
    )
  );

create policy pharmacies_read on pharmacies
  for select using (approval_status = 'approved' or is_super_admin());
create policy pharmacies_admin on pharmacies
  for all using (is_super_admin()) with check (is_super_admin());

create policy medicine_orders_all on medicine_orders
  for all using (is_member_of_clinic(clinic_id))
  with check (is_member_of_clinic(clinic_id));
create policy medicine_order_items_all on medicine_order_items
  for all using (
    exists (
      select 1 from medicine_orders mo where mo.id = medicine_order_items.medicine_order_id and is_member_of_clinic(mo.clinic_id)
    )
  );

-- notifications, audit_logs, subscriptions, tickets, contact_inquiries
create policy notifications_scoped on notifications
  for select using (user_id = auth.uid() or is_member_of_clinic(clinic_id));
create policy audit_logs_read on audit_logs
  for select using (
    is_super_admin() or has_clinic_role(clinic_id, array['clinic_owner']::user_role_type[])
  );
create policy subscription_plans_read on subscription_plans
  for select using (true);
create policy subscription_plans_admin on subscription_plans
  for all using (is_super_admin()) with check (is_super_admin());
create policy clinic_subscriptions_read on clinic_subscriptions
  for select using (is_member_of_clinic(clinic_id));
create policy clinic_subscriptions_admin on clinic_subscriptions
  for all using (is_super_admin()) with check (is_super_admin());
create policy support_tickets_scoped on support_tickets
  for all using (is_super_admin() or is_member_of_clinic(clinic_id));
create policy contact_inquiries_admin on contact_inquiries
  for select using (is_super_admin());
create policy contact_inquiries_public_insert on contact_inquiries
  for insert with check (true);

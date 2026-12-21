-- ============================================================================
-- Migration 0003: Development Seed Data (Clearly marked is_demo = true)
-- Run ONLY in development / staging environments. Never seed default passwords
-- into production!
-- ============================================================================

insert into subscription_plans (id, code, name, monthly_price_inr, max_doctors, max_staff, monthly_wa_quota, features)
values
  ('10000000-0000-0000-0000-000000000001', 'starter', 'Starter Clinic', 999, 2, 4, 1000, '["WhatsApp QR Onboarding","Patient Records","Appointments","Follow-up Reminders"]'::jsonb),
  ('10000000-0000-0000-0000-000000000002', 'growth', 'Growth Clinic', 2499, 6, 12, 4000, '["Everything in Starter","Lab Booking Workflow","Prescription Ordering","Clinic Analytics"]'::jsonb),
  ('10000000-0000-0000-0000-000000000003', 'multi_branch', 'Multi-Branch Network', 5999, 20, 40, 15000, '["Everything in Growth","Dedicated Onboarding","Priority Support","Custom WhatsApp Number"]'::jsonb)
on conflict (code) do nothing;

insert into clinics (id, clinic_code, name, city, state, address, phone, email, specialization, status, is_demo)
values
  ('20000000-0000-0000-0000-000000000001', 'KNP_AASTHA_101', 'Aastha Care Clinic (Demo)', 'Kanpur', 'Uttar Pradesh', '14/28 Civil Lines, Near Green Park, Kanpur', '+919839001101', 'desk@aasthacare.example', 'General Medicine & Diabetes', 'active', true),
  ('20000000-0000-0000-0000-000000000002', 'VNS_KASHI_202', 'Kashi Wellness Polyclinic (Demo)', 'Varanasi', 'Uttar Pradesh', 'B-21 Sigra Road, Varanasi', '+919415002202', 'desk@kashiwellness.example', 'Family Medicine & Pediatrics', 'active', true)
on conflict (clinic_code) do nothing;

insert into laboratories (id, name, city, address, phone, email, accreditation, license_number, service_areas, approval_status, is_demo)
values
  ('30000000-0000-0000-0000-000000000001', 'Kanpur Diagnostic Centre (Demo)', 'Kanpur', 'Swaroop Nagar, Kanpur', '+915122550011', 'orders@kanpurdiag.example', 'NABL Pending Verification (Demo)', 'UP-LAB-KNP-001', array['Civil Lines','Swaroop Nagar','Kakadeo','Kidwai Nagar'], 'approved', true),
  ('30000000-0000-0000-0000-000000000002', 'Banaras PathCare Labs (Demo)', 'Varanasi', 'Lanka Main Road, Varanasi', '+915422310022', 'orders@banaraspath.example', 'NABL Pending Verification (Demo)', 'UP-LAB-VNS-002', array['Lanka','Sigra','Bhelupur','Assi'], 'approved', true)
on conflict do nothing;

insert into lab_tests (laboratory_id, code, name, category, sample_type, price_inr, turnaround_hours, home_collection_available, requires_authorization)
values
  ('30000000-0000-0000-0000-000000000001', 'CBC', 'Complete Blood Count (CBC)', 'Hematology', 'Blood (EDTA)', 350, 12, true, false),
  ('30000000-0000-0000-0000-000000000001', 'HBA1C', 'HbA1c (Glycated Hemoglobin)', 'Diabetes', 'Blood (EDTA)', 550, 18, true, true),
  ('30000000-0000-0000-0000-000000000001', 'LIPID', 'Lipid Profile', 'Biochemistry', 'Blood (Serum)', 700, 24, true, true),
  ('30000000-0000-0000-0000-000000000002', 'TSH', 'Thyroid Profile (TSH, T3, T4)', 'Endocrinology', 'Blood (Serum)', 650, 24, true, true),
  ('30000000-0000-0000-0000-000000000002', 'LFT', 'Liver Function Test (LFT)', 'Biochemistry', 'Blood (Serum)', 600, 18, true, true)
on conflict (laboratory_id, code) do nothing;

insert into pharmacies (id, name, city, address, phone, email, drug_license_number, approval_status, is_demo)
values
  ('40000000-0000-0000-0000-000000000001', 'Shree Ganesh Medical Store (Demo)', 'Kanpur', 'Arya Nagar Crossing, Kanpur', '+915122540088', 'rx@ganeshmedical.example', 'UP-DL-KNP-20B-8812', 'approved', true),
  ('40000000-0000-0000-0000-000000000002', 'Varanasi MedPlus Partner (Demo)', 'Varanasi', 'Bhelupur Square, Varanasi', '+915422400099', 'rx@vnsmedpartner.example', 'UP-DL-VNS-20B-4419', 'approved', true)
on conflict do nothing;

insert into clinic_subscriptions (clinic_id, plan_id, status, current_period_start, current_period_end)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'active', now(), now() + interval '30 days'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'trial', now(), now() + interval '14 days')
on conflict (clinic_id) do nothing;

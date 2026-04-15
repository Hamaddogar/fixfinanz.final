-- Insert demo types data
INSERT INTO public.demo_types (name, firstname, lastname, email, mobile_phone, office_phone, company_name, answer_options_number, answer_options, customer_type)
VALUES
  ('BKV', true, true, true, true, false, true, 2, '["Interested in coverage", "Need consultation"]'::jsonb, 'business'),
  ('BauFi', true, true, true, true, true, true, 3, '["Looking for mortgage", "Refinancing", "Construction loan"]'::jsonb, 'private'),
  ('PKV', true, true, true, true, false, false, 2, '["Private insurance inquiry", "Compare plans"]'::jsonb, 'private'),
  ('KFZ', true, true, true, true, false, false, 1, '["Vehicle insurance quote"]'::jsonb, 'private'),
  ('Altersvorsorge', true, true, true, true, false, true, 2, '["Retirement planning", "Pension advice"]'::jsonb, 'private'),
  ('Lebensversicherung', true, true, true, true, false, false, 2, '["Life insurance", "Term life"]'::jsonb, 'private'),
  ('Berufsunfähigkeit', true, true, true, true, false, true, 2, '["Disability insurance", "Income protection"]'::jsonb, 'private'),
  ('Rechtsschutz', true, true, true, true, false, false, 1, '["Legal protection insurance"]'::jsonb, 'private');

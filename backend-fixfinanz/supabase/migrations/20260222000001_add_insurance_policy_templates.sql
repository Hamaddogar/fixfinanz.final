-- Admin-defined insurance policy templates (used when customers create contracts)

CREATE TABLE IF NOT EXISTS public.insurance_policy_templates (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id),

  visible_role10 boolean NOT NULL DEFAULT false,
  visible_role11 boolean NOT NULL DEFAULT false,
  role11_groups public.professional_group[] NOT NULL DEFAULT '{}'::public.professional_group[],

  created_by uuid REFERENCES public.users(id),

  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS insurance_policy_templates_category_id_idx
  ON public.insurance_policy_templates(category_id);

CREATE INDEX IF NOT EXISTS insurance_policy_templates_visibility_idx
  ON public.insurance_policy_templates(visible_role10, visible_role11);

CREATE INDEX IF NOT EXISTS insurance_policy_templates_role11_groups_gin_idx
  ON public.insurance_policy_templates
  USING GIN (role11_groups);

-- Enable RLS (optional, but consistent with other tables)
ALTER TABLE public.insurance_policy_templates ENABLE ROW LEVEL SECURITY;

-- Read access for authenticated users (backend still enforces visibility strictly)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='insurance_policy_templates'
      AND policyname='Users can view insurance policy templates'
  ) THEN
    CREATE POLICY "Users can view insurance policy templates"
      ON public.insurance_policy_templates FOR SELECT
      USING (is_deleted = false);
  END IF;
END $$;

-- Write access restricted to admin/co-admin JWT role claim
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='insurance_policy_templates'
      AND policyname='Admins can manage insurance policy templates'
  ) THEN
    CREATE POLICY "Admins can manage insurance policy templates"
      ON public.insurance_policy_templates
      FOR ALL
      USING ((auth.jwt() ->> 'role') IN ('admin','co-admin') AND is_deleted = false)
      WITH CHECK ((auth.jwt() ->> 'role') IN ('admin','co-admin'));
  END IF;
END $$;

-- updated_at trigger (function exists in init.sql)
DROP TRIGGER IF EXISTS handle_insurance_policy_templates_updated_at ON public.insurance_policy_templates;
CREATE TRIGGER handle_insurance_policy_templates_updated_at
  BEFORE UPDATE ON public.insurance_policy_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Link contracts to templates (optional for backwards compatibility)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'contracts'
  ) THEN
    ALTER TABLE public.contracts
      ADD COLUMN IF NOT EXISTS policy_template_id uuid;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'contracts_policy_template_id_fkey'
    ) THEN
      ALTER TABLE public.contracts
        ADD CONSTRAINT contracts_policy_template_id_fkey
        FOREIGN KEY (policy_template_id)
        REFERENCES public.insurance_policy_templates(id);
    END IF;
  END IF;
END $$;

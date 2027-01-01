ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sync_version bigint NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.bump_product_sync_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.sync_version := OLD.sync_version + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_sync_version_bump ON public.products;
CREATE TRIGGER products_sync_version_bump
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.bump_product_sync_version();

CREATE TABLE IF NOT EXISTS public.spreadsheet_sync_state (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_row_id text NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  base_version bigint NOT NULL,
  base_snapshot jsonb NOT NULL,
  tombstoned_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, source_row_id)
);

CREATE TABLE IF NOT EXISTS public.spreadsheet_sync_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_row_id text NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  base_snapshot jsonb NOT NULL,
  database_snapshot jsonb NOT NULL,
  spreadsheet_snapshot jsonb NOT NULL,
  conflicting_fields text[] NOT NULL,
  conflict_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS spreadsheet_sync_conflicts_org_status_idx
  ON public.spreadsheet_sync_conflicts (organization_id, status, created_at);

ALTER TABLE public.spreadsheet_sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spreadsheet_sync_conflicts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.spreadsheet_sync_state, public.spreadsheet_sync_conflicts
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.spreadsheet_sync_state, public.spreadsheet_sync_conflicts
  TO service_role;

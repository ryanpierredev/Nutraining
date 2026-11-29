BEGIN;

ALTER TABLE public.nt_plans
  ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD COLUMN legacy_item_writes BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN retired_items JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(retired_items) = 'array');

-- A logged slot stays with its exercise or meal after items move or are removed.
ALTER TABLE public.nt_plan_logs
  DROP CONSTRAINT nt_plan_logs_item_index_check,
  ADD CONSTRAINT nt_plan_logs_item_index_check CHECK (item_index >= -1);

ALTER TABLE public.nt_exercise_loads
  DROP CONSTRAINT nt_exercise_loads_item_index_check,
  ALTER COLUMN item_index TYPE INTEGER,
  ADD CONSTRAINT nt_exercise_loads_item_index_check CHECK (item_index >= 0);

INSERT INTO public.nt_schema_migrations(version) VALUES (7);
COMMIT;

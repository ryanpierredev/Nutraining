BEGIN;

ALTER TABLE public.nt_exercise_loads
  ALTER COLUMN weight_kg DROP NOT NULL,
  ADD COLUMN repetitions INTEGER CHECK (repetitions BETWEEN 1 AND 9999),
  ADD CONSTRAINT nt_exercise_loads_has_result CHECK (weight_kg IS NOT NULL OR repetitions IS NOT NULL);

INSERT INTO public.nt_schema_migrations(version) VALUES (8);
COMMIT;

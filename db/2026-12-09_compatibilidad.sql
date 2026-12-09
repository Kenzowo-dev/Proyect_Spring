-- REVISIÓN MANUAL, NO SE EJECUTA DESDE LA APLICACIÓN.
-- PostgreSQL: compatible con registros históricos; ejecutar solo tras respaldo y acuerdo con el administrador.
BEGIN;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS stock_actual INTEGER;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS stock_minimo INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS nombre_completo VARCHAR(100);
COMMIT;

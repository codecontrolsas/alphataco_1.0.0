-- Ticket 961: archivos anteriores de cada documento (rutas en `document-files-expired`). La renovacion en lote cambia de
-- carpeta en cada subida, asi que las versiones viejas no se pueden encontrar por la carpeta del archivo vigente.
ALTER TABLE "public"."documents_employees" ADD COLUMN IF NOT EXISTS "previous_paths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "public"."documents_equipment" ADD COLUMN IF NOT EXISTS "previous_paths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

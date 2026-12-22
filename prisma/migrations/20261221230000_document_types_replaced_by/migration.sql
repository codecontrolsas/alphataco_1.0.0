-- Ticket 962: tipos de documento que reemplazan a este. Si alguno esta cargado y vigente, este no se pide.
ALTER TABLE "public"."document_types" ADD COLUMN IF NOT EXISTS "replaced_by_type_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

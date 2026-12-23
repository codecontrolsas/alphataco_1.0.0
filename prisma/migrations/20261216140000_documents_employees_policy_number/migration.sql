-- Ticket 922: N° de póliza o contrato en documentos de empleados (ART, SVO), igual que en equipos.
ALTER TABLE "public"."documents_employees" ADD COLUMN IF NOT EXISTS "policy_number" TEXT;

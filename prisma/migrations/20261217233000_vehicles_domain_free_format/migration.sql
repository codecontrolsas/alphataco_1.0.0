-- Ticket 930: equipos sin patente automotor (grúas, unidades identificadas por modelo).
-- Marcado, el formulario no le exige al dominio el formato de patente según el año.
ALTER TABLE "vehicles" ADD COLUMN "domain_free_format" BOOLEAN NOT NULL DEFAULT false;

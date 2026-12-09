-- Reglas de precio: la corrida guarda su vigencia, el factor y los coeficientes, y el nombre de la regla al ejecutarla.
-- Con eso el historial de ejecuciones puede explicar cada corrida y la base impide correr dos veces la misma regla
-- con la misma vigencia (el aumento se aplicaria dos veces).
ALTER TABLE "price_update_runs"
  ADD COLUMN "valid_from" DATE,
  ADD COLUMN "factor" DECIMAL(20, 10),
  ADD COLUMN "coefficients" JSONB,
  ADD COLUMN "rule_name" TEXT;

-- Corridas existentes: el nombre actual de la regla y la vigencia de sus revisiones (todas las de una corrida comparten
-- fecha). La vigencia se completa solo si no hay dos corridas de la misma regla con la misma fecha, para no chocar con
-- el indice unico de abajo.
UPDATE "price_update_runs" r
SET "rule_name" = pr."name"
FROM "price_update_rules" pr
WHERE pr."id" = r."rule_id" AND r."rule_name" IS NULL;

WITH run_dates AS (
  SELECT r."id", r."rule_id", MIN(v."valid_from") AS valid_from
  FROM "price_update_runs" r
  JOIN "service_item_price_revisions" v ON v."run_id" = r."id"
  WHERE r."rule_id" IS NOT NULL
  GROUP BY r."id", r."rule_id"
), unique_dates AS (
  SELECT d.*, COUNT(*) OVER (PARTITION BY d."rule_id", d.valid_from) AS repeated
  FROM run_dates d
)
UPDATE "price_update_runs" r
SET "valid_from" = u.valid_from
FROM unique_dates u
WHERE u."id" = r."id" AND u.repeated = 1;

CREATE UNIQUE INDEX "uq_price_update_runs_rule_valid_from"
  ON "price_update_runs" ("rule_id", "valid_from")
  WHERE ("rule_id" IS NOT NULL AND "valid_from" IS NOT NULL);

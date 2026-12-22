-- Ticket 968: bloque del legajo al que pertenece cada tipo de documento. La ficha del empleado y del equipo agrupa los
-- documentos por bloque. Valores y etiquetas: src/features/Documentacion/shared/lib/document-categories.ts.
ALTER TABLE public.document_types
  ADD COLUMN category text NOT NULL DEFAULT 'other'
  CONSTRAINT document_types_category_check
    CHECK (category IN ('identity', 'insurance', 'technical', 'social_security', 'safety', 'other'));

-- Carga inicial por el nombre del tipo: gana la primera regla que coincide. Es una sugerencia, se cambia desde el tipo.
UPDATE public.document_types SET category = CASE
  WHEN name ~* '(alta temprana|\mdni\M|cuil|documento de identidad|contrato de trabajo)'
    THEN 'identity'
  WHEN name ~* '((\mf\.?|formulario) ?931|recibo|sueldo|sindical|n[oó]mina|\marca\M|afip|plan(es)? de pago|aportes|monotributo|ganancias|iibb|ingresos brutos|libre deuda|retenci[oó]n)'
    THEN 'social_security'
  WHEN name ~* '(\mart\M|seguro|p[oó]liza|no repetici[oó]n|accidentes personales|responsabilidad civil|\maap\M)'
    THEN 'insurance'
  WHEN name ~* '(examen|preocupacional|peri[oó]dico m[eé]dico|\mepp\M|elementos de protecci[oó]n|seguridad|higiene|inducci[oó]n|\mapto\M|aptitud|libreta sanitaria|vacuna|\mhse\M|capacitaci[oó]n|trabajo en altura|espacios? confinados?|medio ambiente|permiso de trabajo)'
    THEN 'safety'
  WHEN name ~* '(licencia|habilitaci[oó]n|\mvtv\M|\mrto\M|revisi[oó]n t[eé]cnica|curso|carnet|inspecci[oó]n|oblea|certificaci[oó]n|certificado|matr[ií]cula|izaje|operador|manejo defensivo|t[ií]tulo del (veh[ií]culo|automotor)|c[eé]dula|\mruta\M|0 ?km)'
    THEN 'technical'
  WHEN name ~* '(cuit|inscripci[oó]n|t[ií]tulo|constancia de alta|estatuto|\macta\M|pasaporte)'
    THEN 'identity'
  ELSE 'other'
END;

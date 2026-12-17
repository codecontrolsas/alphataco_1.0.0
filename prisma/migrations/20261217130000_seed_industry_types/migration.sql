-- Rubros (catalogo global sin pantalla de carga): las instancias nuevas no los tenian y el selector de
-- rubro de la empresa quedaba vacio. Idempotente: no duplica nombres que ya existan.
SELECT setval(pg_get_serial_sequence('public.industry_type', 'id'),
  GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.industry_type), 1));

INSERT INTO public.industry_type (name, is_active) VALUES
  ('Petróleo y gas', true),
  ('Transporte', true),
  ('Construcción', true),
  ('Minería', true)
ON CONFLICT (name) DO NOTHING;

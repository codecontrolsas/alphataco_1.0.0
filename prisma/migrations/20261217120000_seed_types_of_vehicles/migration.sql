-- Catalogo global de clases de equipo. Las instancias nuevas se crearon sin filas y el alta de equipos
-- no ofrecia nada en "Tipo de equipo". La app solo trabaja con id 1 (Vehiculos); 2 (Otros) completa el catalogo.
INSERT INTO public.types_of_vehicles (id, name, is_active) VALUES
  (1, 'Vehículos', true),
  (2, 'Otros', true)
ON CONFLICT (id) DO NOTHING;

SELECT setval(
  pg_get_serial_sequence('public.types_of_vehicles', 'id'),
  GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.types_of_vehicles), 1)
);

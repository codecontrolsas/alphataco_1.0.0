-- Limpieza de diagramas: pestaña `empleados:clear_diagrams` (ver y borrar), mismo contenido que declaran
-- permissions-map.ts y permission-catalog.ts. Se asigna solo a los 3 roles de acceso completo; los roles propios de
-- cada empresa la reciben a mano desde el editor de permisos. Idempotente.

INSERT INTO tabs (id, module_id, slug, name, description, order_index, parent_tab_id)
SELECT v.* FROM (VALUES
  ('20000000-0000-0000-0000-000000000035'::uuid, '3c54a757-162c-4afc-8ea5-dca462f92e0c'::uuid, 'clear_diagrams',
   'Limpiar diagramas', 'Borrar días ya cargados, por empleado, fecha y tipo de novedad', 4,
   '20000000-0000-0000-0000-000000000003'::uuid)
) AS v(id, module_id, slug, name, description, order_index, parent_tab_id)
WHERE EXISTS (SELECT 1 FROM tabs t WHERE t.id = '20000000-0000-0000-0000-000000000003')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

INSERT INTO role_permissions (role_id, tab_id, action_id)
SELECT r.id, t.id, a.id
FROM roles r
JOIN tabs t ON t.id = '20000000-0000-0000-0000-000000000035'::uuid
JOIN actions a ON a.slug IN ('view', 'delete')
WHERE r.slug IN ('admin', 'administrador', 'full-access-provisional')
ON CONFLICT (role_id, tab_id, action_id) DO NOTHING;

-- Ticket 923: borrar convenios desde Configuración → Convenios colectivos (`configuracion:convenios:delete`).
-- Se asigna solo a los 3 roles de acceso completo; los roles propios de cada empresa la reciben a mano
-- desde el editor de permisos. Idempotente.

INSERT INTO actions (slug, name)
VALUES ('delete', 'Eliminar')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO role_permissions (role_id, tab_id, action_id)
SELECT r.id, t.id, a.id
FROM roles r
JOIN tabs t ON t.id = '10000000-0000-0000-0000-000000000023'::uuid
JOIN actions a ON a.slug = 'delete'
WHERE r.slug IN ('admin', 'administrador', 'full-access-provisional')
ON CONFLICT (role_id, tab_id, action_id) DO NOTHING;

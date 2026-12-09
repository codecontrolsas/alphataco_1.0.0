-- Programas preventivos (daily 9/12): cada empresa arma sus programas con tareas de Reparaciones
-- y Grupos de mantenimiento, y reemplazan a los 4 tipos fijos del pedido preventivo. Un programa
-- vale para equipos, equipamientos o ambos. Sin frecuencia por ahora.

CREATE TABLE public.maintenance_preventive_programs (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid        NOT NULL DEFAULT public.app_current_company_id()
                          REFERENCES public.company(id) ON DELETE CASCADE,
  name        text        NOT NULL,
  description text,
  applies_to  text        NOT NULL DEFAULT 'both',
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_preventive_programs_applies_to_ck
    CHECK (applies_to IN ('vehicle', 'other_equipment', 'both')),
  CONSTRAINT maintenance_preventive_programs_company_name_key UNIQUE (company_id, name)
);
CREATE INDEX idx_maintenance_preventive_programs_company ON public.maintenance_preventive_programs (company_id);

CREATE TABLE public.maintenance_preventive_program_items (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid        NOT NULL DEFAULT public.app_current_company_id()
                             REFERENCES public.company(id) ON DELETE CASCADE,
  program_id     uuid        NOT NULL REFERENCES public.maintenance_preventive_programs(id) ON DELETE CASCADE,
  repair_type_id uuid        REFERENCES public.types_of_repairs(id) ON DELETE CASCADE,
  group_id       uuid        REFERENCES public.maintenance_request_groups(id) ON DELETE CASCADE,
  sort_order     integer     NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  -- Cada fila es una tarea o un grupo, nunca las dos ni ninguna.
  CONSTRAINT maintenance_preventive_program_items_target_ck
    CHECK ((repair_type_id IS NULL) <> (group_id IS NULL))
);
CREATE INDEX idx_mpp_items_program ON public.maintenance_preventive_program_items (program_id);
CREATE INDEX idx_mpp_items_company ON public.maintenance_preventive_program_items (company_id);
CREATE UNIQUE INDEX uq_mpp_items_program_repair ON public.maintenance_preventive_program_items (program_id, repair_type_id) WHERE repair_type_id IS NOT NULL;
CREATE UNIQUE INDEX uq_mpp_items_program_group ON public.maintenance_preventive_program_items (program_id, group_id) WHERE group_id IS NOT NULL;

-- El pedido recuerda de qué programa salió; preventive_type sigue guardando el nombre para
-- las pantallas e informes que ya lo muestran.
ALTER TABLE public.maintenance_requests
  ADD COLUMN preventive_program_id uuid
  REFERENCES public.maintenance_preventive_programs(id) ON DELETE SET NULL;
CREATE INDEX idx_maintenance_requests_preventive_program ON public.maintenance_requests (preventive_program_id);

SELECT public.app_enable_tenant_isolation('public.maintenance_preventive_programs');
SELECT public.app_enable_tenant_isolation('public.maintenance_preventive_program_items');
-- Compuerta del módulo: sin «mantenimiento» activo, las tablas no devuelven filas.
SELECT public.app_enable_module_gate('public.maintenance_preventive_programs', ARRAY['mantenimiento']::text[]);
SELECT public.app_enable_module_gate('public.maintenance_preventive_program_items', ARRAY['mantenimiento']::text[]);

-- Tab de permisos: Configuración → Mantenimiento → Preventivos. Tolerante a una base sin seed
-- (el seed la crea desde permissions-map.ts).
INSERT INTO tabs (id, module_id, slug, name, description, order_index, parent_tab_id)
SELECT '10000000-0000-0000-0000-000000000163', p.module_id, 'preventive_programs',
       'Programas preventivos', 'Programas de mantenimiento preventivo armados con tareas y grupos', 6, p.id
FROM tabs p
WHERE p.id = '10000000-0000-0000-0000-000000000016'
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

-- Solo los 3 roles de sistema (regla del proyecto).
INSERT INTO role_permissions (role_id, tab_id, action_id)
SELECT r.id, t.id, a.id
FROM roles r
JOIN tabs t ON t.id = '10000000-0000-0000-0000-000000000163'
JOIN actions a ON a.slug IN ('view', 'create', 'update', 'delete')
WHERE r.slug IN ('admin', 'administrador', 'full-access-provisional')
ON CONFLICT (role_id, tab_id, action_id) DO NOTHING;

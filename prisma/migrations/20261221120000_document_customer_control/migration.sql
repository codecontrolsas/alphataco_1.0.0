-- Ticket 967: control documental por cliente, opcional. Con el control encendido, cada documento de personal o equipos se
-- presenta, aprueba o rechaza por cada cliente. Sin control (o con el módulo `control_documental` apagado), lo cargado y
-- vigente vale como aprobado: no hay filas que mirar.

-- Interruptor de la empresa (Configuración → Tipos de documento → Control documental). Sin fila = apagado.
CREATE TABLE public.document_control_settings (
  company_id uuid PRIMARY KEY DEFAULT public.app_current_company_id() REFERENCES public.company (id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  -- «Dejar todo pendiente» al encender: las decisiones anteriores a este momento no cuentan (quedan como historia).
  counts_from timestamptz,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);
SELECT public.app_enable_tenant_isolation('public.document_control_settings');
SELECT public.app_enable_module_gate('public.document_control_settings', ARRAY['control_documental']::text[]);

-- Una fila por (carga de un documento, cliente). Sin fila = sin presentar. `document_uploaded_at` es el `created_at` del
-- documento al decidir: renovar o reemplazar el archivo lo cambia, así que la decisión deja de valer sin borrarse.
CREATE TABLE public.document_customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL DEFAULT public.app_current_company_id(),
  employee_document_id uuid REFERENCES public.documents_employees (id) ON DELETE CASCADE,
  equipment_document_id uuid REFERENCES public.documents_equipment (id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers (id) ON DELETE CASCADE,
  document_uploaded_at timestamptz NOT NULL,
  state text NOT NULL CHECK (state IN ('presentado', 'aprobado', 'rechazado')),
  -- A quién se presentó (el cliente o su estudio auditor).
  presented_to text,
  presented_at timestamptz,
  presented_by uuid,
  resolved_at timestamptz,
  resolved_by uuid,
  -- Motivo del rechazo.
  reason text,
  -- `activation`: aprobado en bloque al encender el control, no por una revisión.
  origin text NOT NULL DEFAULT 'review' CHECK (origin IN ('review', 'activation')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_customer_reviews_one_document CHECK (num_nonnulls(employee_document_id, equipment_document_id) = 1),
  CONSTRAINT document_customer_reviews_reject_reason CHECK (state <> 'rechazado' OR length(btrim(reason)) > 0),
  CONSTRAINT document_customer_reviews_employee_key UNIQUE (employee_document_id, customer_id, document_uploaded_at),
  CONSTRAINT document_customer_reviews_equipment_key UNIQUE (equipment_document_id, customer_id, document_uploaded_at)
);
CREATE INDEX idx_document_customer_reviews_company ON public.document_customer_reviews (company_id);
CREATE INDEX idx_document_customer_reviews_customer ON public.document_customer_reviews (customer_id);
SELECT public.app_enable_tenant_isolation('public.document_customer_reviews');
SELECT public.app_enable_module_gate('public.document_customer_reviews', ARRAY['control_documental']::text[]);

-- Pestañas de permisos: la configuración del control y la revisión por cliente. Son del módulo `control_documental`: con el
-- módulo apagado no se ven. Mismo contenido que src/features/Permissions/permissions-map.ts. Solo los 3 roles de acceso
-- completo; los roles propios de cada empresa los reciben a mano desde el editor.
INSERT INTO tabs (id, module_id, slug, name, description, order_index, parent_tab_id)
SELECT v.id, m.module_id, v.slug, v.name, v.description, v.order_index, v.parent_tab_id
FROM (VALUES
  ('60000000-0000-0000-0000-000000000967'::uuid, 'control-documental', 'Control documental',
   'Encender o apagar la aprobación de documentos por cliente', 10, '50000000-0000-0000-0000-000000000004'::uuid),
  ('50000000-0000-0000-0000-000000000967'::uuid, 'revision-por-cliente', 'Revisión por cliente',
   'Presentar, aprobar o rechazar documentos para cada cliente', 10, NULL::uuid)
) AS v(id, slug, name, description, order_index, parent_tab_id)
JOIN tabs m ON m.id = CASE v.slug
  WHEN 'control-documental' THEN '50000000-0000-0000-0000-000000000004'::uuid
  ELSE '50000000-0000-0000-0000-000000000005'::uuid END
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

INSERT INTO role_permissions (role_id, tab_id, action_id)
SELECT r.id, t.id, a.id
FROM roles r
CROSS JOIN (VALUES
  ('60000000-0000-0000-0000-000000000967'::uuid, ARRAY['view', 'update']),
  ('50000000-0000-0000-0000-000000000967'::uuid, ARRAY['view', 'approve'])
) AS v(tab_id, action_slugs)
JOIN tabs t ON t.id = v.tab_id
JOIN actions a ON a.slug = ANY(v.action_slugs)
WHERE r.slug IN ('admin', 'administrador', 'full-access-provisional')
ON CONFLICT (role_id, tab_id, action_id) DO NOTHING;

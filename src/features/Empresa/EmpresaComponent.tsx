import { Skeleton } from '@/components/ui/skeleton';
import MensureUnitsWrapper from '@/features/Comercial/Comerce/components/MensureUnitsWrapper';
import TiposDocumentosTabContent from '@/features/Documentacion/TiposDocumentos/TiposDocumentosTabContent';
import { MensureUnitsTableSkeleton } from '@/features/Empresa/Clientes/components/meansure_units/fallback/MensureUnitsTableSkeleton';
import { getUserPermissionsMapServer } from '@/features/Permissions/actions/permissions.server';
import PurchasesSettingsTabContent from '@/features/Purchases/Settings/SettingsTabContent';
import { PurchasesSettingsSkeleton } from '@/features/Purchases/Settings/fallback/PurchasesSettingsSkeleton';
import { SectionManagerServer } from '@/features/TabsManager/SectionManagerServer';
import TreasurySettingsTabContent from '@/features/Treasury/Settings/SettingsTabContent';
import { TreasurySettingsSkeleton } from '@/features/Treasury/Settings/fallback/TreasurySettingsSkeleton';
import WarehouseSettingsTabContent from '@/features/Warehouses/Settings/SettingsTabContent';
import { SettingsSkeleton as WarehouseSettingsSkeleton } from '@/features/Warehouses/Settings/fallback/SettingsSkeleton';
import { SectionErrorBoundary } from '@/shared/components/common/SectionErrorBoundary';
import { Suspense } from 'react';
import EquipmentsTabContent from './Equipos/EquipmentsTabContent';
import GeneralTabContent from './General/GeneralTabContent';
import { TableSubtabSkeleton } from './General/fallback/SubtabSkeletons';
import RrhhTabContent from './RRHH/RrhhTabContent';
import TallerSectionContent from './Taller/TallerSectionContent';
import UsersTabComponent from './Usuarios/UsersTabComponent';

/**
 * Módulo Configuración (antes "Empresa").
 *
 * Concentra todo lo que se configura una vez y se usa en el resto del sistema. Tres de sus
 * secciones llegaron desde otros módulos, donde estaban mezcladas con el trabajo del día a día:
 *
 * - **Mantenimiento** junta cuatro pantallas que estaban en dos lugares distintos: talleres y
 *   sectores eran una subtab de General, y tipos de reparación y grupos eran la tab
 *   Configuración del módulo Mantenimiento. Configurar un taller y configurar las reparaciones
 *   que hace ese taller es lo mismo, así que van en una sola vista.
 * - **Documentos** (tipos de documento) era la tab Tipos de Documentos del módulo Documentación.
 * - **General** sumó los KPIs, que estaban en Dashboard > Estadísticas: definir qué se mide es
 *   configuración; el Dashboard sólo lo muestra.
 *
 * Los `tabId` de las tres viajaron sin cambiar, así que los permisos ya asignados siguen
 * valiendo (ver la migración del rename).
 *
 * Configuración de cada módulo (daily del 9/12): Comercial (unidades de medida), Almacenes, Compras y Tesorería
 * tenían su configuración como una sección más del módulo. Ahora es una sección acá, pero conserva el permiso de su
 * módulo (`comercial:mensure_units`, `almacenes:config-almacen`, …). Así queda modular sin lógica extra: si la empresa
 * no tiene el módulo o lo apaga, `get_user_permissions` no devuelve ese permiso y la sección desaparece del sidebar y
 * de esta página. Los enlaces viejos (`/dashboard/warehouse?tab=config-almacen`, etc.) redirigen acá.
 *
 * Navegación (rediseño de Configuración): el sidebar de la app es la única navegación entre
 * secciones; dentro de cada sección, las vistas van en pestañas horizontales (`?subtab=`) con el
 * contenido a ancho completo. "Usuarios y accesos" tiene su propio ítem en el sidebar, así que se
 * monta como sección aparte (antes era además una pestaña de Organización: dos caminos al mismo
 * lugar). Conserva su URL de siempre, `?tab=general&subtab=users` (y `?subtab=users`).
 */
export default async function EmpresaComponent({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  // Obtener permisos (usará cache pre-cargado en layout, sin query adicional)
  const permissions = await getUserPermissionsMapServer();

  const tab = typeof searchParams.tab === 'string' ? searchParams.tab : undefined;
  const isUsersSection = tab === 'users' || ((!tab || tab === 'general') && searchParams.subtab === 'users');
  // Solo para elegir la sección activa: el contenido recibe la URL tal cual (Usuarios conserva `tab`/`subtab`).
  const sectionParams = isUsersSection ? { ...searchParams, tab: 'users' } : searchParams;

  return (
    <SectionManagerServer
      paramName="tab"
      searchParams={sectionParams}
      defaultTab="general"
      permissions={permissions}
      tabs={[
        {
          value: 'general',
          label: 'Organización',
          description: 'Datos de la empresa, datos fiscales, estructura, documentos e indicadores',
          moduleSlug: 'configuracion',
          tabSlug: 'general',
          content: <GeneralTabContent searchParams={searchParams} permissions={permissions} />,
        },
        {
          value: 'users',
          href: '?tab=general&subtab=users',
          label: 'Usuarios y accesos',
          description: 'Usuarios, roles y permisos, y accesos externos a la API',
          moduleSlug: 'configuracion',
          tabSlug: 'users',
          content: (
            <Suspense fallback={<TableSubtabSkeleton />}>
              <UsersTabComponent searchParams={searchParams} permissions={permissions} />
            </Suspense>
          ),
        },
        {
          value: 'rrhh',
          label: 'Personal',
          description: 'Tipos de diagrama y de novedad, convenios, contratos, puestos, aptitudes y artículos',
          moduleSlug: 'configuracion',
          tabSlug: 'rrhh',
          content: <RrhhTabContent searchParams={searchParams} permissions={permissions} />,
        },
        {
          value: 'vehicles',
          label: 'Flota',
          description: 'Catálogos de equipos y vehículos',
          moduleSlug: 'configuracion',
          tabSlug: 'vehicles',
          content: <EquipmentsTabContent searchParams={searchParams} permissions={permissions} />,
        },
        {
          value: 'mantenimiento',
          label: 'Taller',
          description: 'Talleres, tipos de reparación, grupos de mantenimiento y catálogos de cubiertas',
          // Quien solo tiene permisos de cubiertas (plantillas, marcas, tipos) también entra a Taller: su vista Cubiertas.
          visibleWhenAny: [
            { moduleSlug: 'configuracion', tabSlug: 'mantenimiento' },
            { moduleSlug: 'mantenimiento', tabSlug: 'plantillas_cubiertas' },
            { moduleSlug: 'mantenimiento', tabSlug: 'marcas_cubiertas' },
            { moduleSlug: 'mantenimiento', tabSlug: 'tipos_cubiertas' },
          ],
          content: <TallerSectionContent searchParams={searchParams} permissions={permissions} />,
        },
        {
          value: 'documentos',
          label: 'Tipos de documento',
          description: 'Documentos que se exigen a empleados, equipos y empresa',
          moduleSlug: 'configuracion',
          tabSlug: 'documentos',
          content: (
            <Suspense fallback={<Skeleton className="h-[400px] w-full rounded-md" />}>
              <TiposDocumentosTabContent searchParams={searchParams} permissions={permissions} />
            </Suspense>
          ),
        },
        {
          value: 'comercial',
          label: 'Comercial',
          description: 'Unidades de medida de los ítems de contrato',
          moduleSlug: 'comercial',
          tabSlug: 'mensure_units',
          content: (
            <SectionErrorBoundary title="No se pudo mostrar Comercial">
              <Suspense fallback={<MensureUnitsTableSkeleton />}>
                <MensureUnitsWrapper searchParams={searchParams} permissions={permissions} />
              </Suspense>
            </SectionErrorBoundary>
          ),
        },
        {
          value: 'almacenes',
          label: 'Almacenes',
          description: 'Categorías de materiales, unidades de medida, salida directa e inventario inicial de cubiertas',
          moduleSlug: 'almacenes',
          tabSlug: 'config-almacen',
          content: (
            <SectionErrorBoundary title="No se pudo mostrar Almacenes">
              <Suspense fallback={<WarehouseSettingsSkeleton />}>
                <WarehouseSettingsTabContent permissions={permissions} />
              </Suspense>
            </SectionErrorBoundary>
          ),
        },
        {
          value: 'compras',
          label: 'Compras',
          description: 'Rubros de proveedor, conceptos de gasto y regímenes de retención',
          moduleSlug: 'compras',
          tabSlug: 'config-compras',
          content: (
            <SectionErrorBoundary title="No se pudo mostrar Compras">
              <Suspense fallback={<PurchasesSettingsSkeleton />}>
                <PurchasesSettingsTabContent permissions={permissions} />
              </Suspense>
            </SectionErrorBoundary>
          ),
        },
        {
          value: 'tesoreria',
          label: 'Tesorería',
          description: 'Cuentas y cajas con su saldo inicial, y conceptos de los movimientos manuales',
          moduleSlug: 'tesoreria',
          tabSlug: 'config-tesoreria',
          content: (
            <SectionErrorBoundary title="No se pudo mostrar Tesorería">
              <Suspense fallback={<TreasurySettingsSkeleton />}>
                <TreasurySettingsTabContent permissions={permissions} />
              </Suspense>
            </SectionErrorBoundary>
          ),
        },
      ]}
    />
  );
}

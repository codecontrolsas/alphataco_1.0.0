import { Skeleton } from '@/components/ui/skeleton';
import { ViewManagerServer } from '@/features/TabsManager/ViewManagerServer';
import { Suspense } from 'react';
import { DiagramClear } from './DiagramClear';
import DiagramFormUpdatedWrapper from './DiagramFormUpdatedWrapper';
import DiagramMassive from './DiagramMassive';
import { DiagramReportsList } from './Reports/DiagramReportsList';
import { DiagramReportsSkeleton } from './Reports/fallback/DiagramReportsSkeleton';
import DiagramCalendar from './calendar/DiagramCalendar';
import { DiagramCalendarSkeleton } from './fallback/DiagramCalendarSkeleton';

/** Filtros `diagOld_*` de la URL como texto estable, para remontar el calendario cuando un enlace los cambia. */
function calendarKey(searchParams: { [key: string]: string | string[] | undefined }) {
  return Object.keys(searchParams)
    .filter((name) => name.startsWith('diagOld_'))
    .sort()
    .map((name) => `${name}=${String(searchParams[name])}`)
    .join('&');
}

/**
 * Sección Diagramas: una vista por tarea (consultar, cargar uno, cargar en lote, limpiar, informar).
 * Los valores de `?subtab=` son los de siempre (el Dashboard enlaza a `old` con filtros `diagOld_*`).
 */
export default async function EmployeesDiagram({
  searchParams,
  permissions,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
  permissions: Record<string, boolean>;
}) {
  return (
    <ViewManagerServer
      paramName="subtab"
      searchParams={searchParams}
      defaultView="old"
      permissions={permissions}
      ariaLabel="Vistas de diagramas"
      views={[
        {
          value: 'old',
          aliases: ['calendario'],
          label: 'Calendario',
          description: 'Novedades cargadas por empleado y día',
          moduleSlug: 'empleados',
          tabSlug: 'old',
          content: (
            <Suspense fallback={<DiagramCalendarSkeleton />}>
              {/* La key cambia solo con una navegación real a otros `diagOld_*` (p. ej. un enlace del Dashboard):
                  los cambios de filtros dentro del calendario actualizan la URL sin pasar por el servidor. */}
              <DiagramCalendar key={calendarKey(searchParams)} />
            </Suspense>
          ),
        },
        {
          value: 'new',
          aliases: ['carga'],
          label: 'Carga individual',
          description: 'Un empleado, uno o varios días',
          moduleSlug: 'empleados',
          tabSlug: 'new',
          content: (
            <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
              <DiagramFormUpdatedWrapper />
            </Suspense>
          ),
        },
        {
          value: 'massive_diagram',
          aliases: ['masiva'],
          label: 'Carga masiva',
          description: 'Un patrón o una novedad para varios empleados',
          moduleSlug: 'empleados',
          tabSlug: 'massive_diagram',
          surface: true,
          content: <DiagramMassive />,
        },
        {
          value: 'clear_diagrams',
          aliases: ['limpiar'],
          label: 'Limpiar diagramas',
          description: 'Borrar días cargados, por empleado, fecha y novedad',
          moduleSlug: 'empleados',
          tabSlug: 'clear_diagrams',
          surface: true,
          content: <DiagramClear />,
        },
        {
          value: 'reports',
          aliases: ['reportes'],
          label: 'Reportes',
          description: 'Totales de novedades por período',
          moduleSlug: 'empleados',
          tabSlug: 'reports',
          content: (
            <Suspense fallback={<DiagramReportsSkeleton />}>
              <DiagramReportsList searchParams={searchParams} />
            </Suspense>
          ),
        },
      ]}
    />
  );
}

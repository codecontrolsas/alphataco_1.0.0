import { TALLER_VIEW_TABS } from '@/features/Mantenimiento/lib/taller-visibility';
import type { ModuleSlug } from '@/features/Permissions/permissions-map';
import { MODULE_ICONS, type ModuleIcon } from '@/shared/constants/module-icons';
import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  BookOpenText,
  Building2,
  Car,
  CircleDot,
  ClipboardList,
  FileCheck,
  FileQuestion,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FileType,
  GitBranch,
  GraduationCap,
  HandCoins,
  HandHelping,
  Landmark,
  Layers,
  LifeBuoy,
  ListChecks,
  Package,
  PackageCheck,
  Percent,
  Plus,
  Receipt,
  ReceiptText,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  Truck,
  Users,
  WalletCards,
  Warehouse,
  Wrench,
  XCircle,
} from 'lucide-react';

/** Icono de un item del sidebar. Misma forma que la del mapa compartido de modulos. */
export type NavIcon = ModuleIcon;

/** Entrada de `visibleWhenAny`: tab del mismo módulo (`string`) o vista de otro módulo (`{ moduleSlug, tabSlug }`). */
export type VisibleWhenAnyEntry = string | { moduleSlug: string; tabSlug: string };

/**
 * Sub-item del sidebar: una tab de primer nivel del modulo.
 *
 * `tabSlug` es a la vez el valor del query param (`?tab=<tabSlug>`) y el slug con el que
 * `permissions-map` identifica la tab: en los 9 modulos con tabs, el `value` que declara
 * el `TabsManagerServer` y su `tabSlug` son el mismo string, y todos usan `paramName="tab"`.
 */
export type NavigationSubLink = {
  name: string;
  tabSlug: string;
  /**
   * Otras tabs que también habilitan este sub-item (una sección que junta varias tabs con permiso propio,
   * ej. Mantenimiento > Gestión = Supervisión + Taller). Un `string` es una tab del mismo módulo; un objeto
   * `{ moduleSlug, tabSlug }` es una vista de OTRO módulo (ej. Almacenes > Cubiertas se ve con el permiso
   * `mantenimiento:catalogo_cubiertas`).
   */
  visibleWhenAny?: VisibleWhenAnyEntry[];
  /**
   * Segundo nivel de la tab (`?subtab=<subTabSlug>`), para las secciones cuyas subtabs se
   * eligen desde el sidebar (hoy: Empleados > Activos / Bajas). Es también el slug de permiso.
   */
  subTabSlug?: string;
  /** Contador a mostrar junto al sub-item (y, plegado, sobre el modulo). */
  badge?: NavBadge;
  /**
   * Ruta propia del sub-item cuando NO vive bajo `?tab=` del módulo (hoy: el Manual de uso, que es
   * una página aparte). El permiso sigue siendo `tabSlug`.
   */
  href?: string;
  /** Se abre en una pestaña nueva (`target="_blank"`): páginas que conviene tener al lado de la app. */
  newTab?: boolean;
};

/** Clave única de un sub-item dentro de su módulo: la subtab si la tiene y, si no, la tab. */
export function subLinkKey(subLink: NavigationSubLink): string {
  return subLink.subTabSlug ?? subLink.tabSlug;
}

/** URL de un sub-item: su `href` propio o, si no tiene, `?tab=` y, si corresponde, `&subtab=`. */
export function subLinkHref(moduleHref: string, subLink: NavigationSubLink): string {
  if (subLink.href) return subLink.href;
  const subTab = subLink.subTabSlug ? `&subtab=${subLink.subTabSlug}` : '';
  return `${moduleHref}?tab=${subLink.tabSlug}${subTab}`;
}

/** Contadores que puede llevar un item del sidebar. */
export type NavBadge = 'support-tickets';

export type NavigationLink = {
  name: string;
  moduleSlug: ModuleSlug;
  href: string;
  icon: NavIcon;
  position: number;
  /**
   * Tabs de primer nivel del modulo, en el orden en que las declara su componente.
   * Se omite en los modulos de una sola tab (Comercial, Formularios, Seleccion): un
   * desplegable con un solo hijo es ruido.
   */
  items?: NavigationSubLink[];
  /** Contador del modulo cuando se dibuja como link directo (sin sub-items visibles). */
  badge?: NavBadge;
};

/**
 * Navegacion del sidebar.
 *
 * Los sub-items NO se derivan de `permissions-map`: las tabs de primer nivel del mapa
 * incluyen entradas que no son tabs sino rutas de detalle (`detalle-empleado`,
 * `detalle-equipo`, `detalle-parte-diario`, `detalle-de-documento`) y, al reves, hay tabs
 * reales que el mapa no lista en primer nivel (`equipments_with_deviations` en Mantenimiento,
 * `vehicles`/`others`/`inactive` en Equipos, que son subtabs de `equipos`). Derivarlos del mapa generaria items que
 * apuntan a un `?tab=` inexistente y el modulo caeria a su tab por defecto en silencio.
 *
 * Por eso se declaran aca, espejando las tabs que realmente monta cada modulo, y se filtran
 * con la MISMA regla de permisos que usa `TabsManagerServer` (ver `buildSidebarItems`).
 *
 * Si se agrega o renombra una tab de primer nivel en un modulo, hay que reflejarlo aca.
 */
export const navigationLinks: NavigationLink[] = [
  {
    name: 'Dashboard',
    moduleSlug: 'dashboard',
    href: '/dashboard',
    icon: MODULE_ICONS.dashboard,
    position: 1,
    // Link directo: los tableros se eligen con el selector «Tablero» dentro del Dashboard.
  },
  {
    name: 'Empleados',
    moduleSlug: 'empleados',
    href: '/dashboard/employee',
    icon: MODULE_ICONS.empleados,
    position: 2,
    items: [
      // Activos / Bajas se eligen con el selector de vista del listado, no desde acá.
      { name: 'Personal', tabSlug: 'employees' },
      { name: 'Diagramas', tabSlug: 'diagrams' },
    ],
  },
  {
    // Una sola seccion: se dibuja como link directo, sin desplegable.
    name: 'Selección',
    moduleSlug: 'seleccion',
    href: '/dashboard/recruitment',
    icon: MODULE_ICONS.seleccion,
    position: 3,
  },
  {
    name: 'Equipos',
    moduleSlug: 'equipos',
    href: '/dashboard/equipment',
    icon: MODULE_ICONS.equipos,
    position: 4,
    items: [
      { name: 'Vehículos', tabSlug: 'vehicles' },
      { name: 'Equipamiento', tabSlug: 'others' },
      { name: 'Dados de baja', tabSlug: 'inactive' },
    ],
  },
  {
    name: 'Comercial',
    moduleSlug: 'comercial',
    href: '/dashboard/comercial',
    icon: MODULE_ICONS.comercial,
    position: 5,
    items: [
      { name: 'Clientes', tabSlug: 'comerce', subTabSlug: 'customers' },
      { name: 'Contratos', tabSlug: 'comerce', subTabSlug: 'service' },
      { name: 'Reglas de precio', tabSlug: 'comerce', subTabSlug: 'reglas-precio' },
      { name: 'Certificaciones', tabSlug: 'comerce', subTabSlug: 'certificaciones' },
      { name: 'Facturación', tabSlug: 'comerce', subTabSlug: 'facturacion' },
      { name: 'Partes diarios', tabSlug: 'comerce', subTabSlug: 'daily_reports' },
    ],
  },
  {
    name: 'Documentación',
    moduleSlug: 'documentacion',
    href: '/dashboard/document',
    icon: MODULE_ICONS.documentacion,
    position: 6,
    items: [
      { name: 'Empleados', tabSlug: 'documentos-de-empleados' },
      { name: 'Equipos', tabSlug: 'documentos-de-equipos' },
      { name: 'Empresa', tabSlug: 'documentos-de-empresa' },
      {
        name: 'Cumplimiento',
        tabSlug: 'cumplimiento-por-cliente',
        visibleWhenAny: ['documentos-de-empleados', 'documentos-de-equipos', 'documentos-de-empresa'],
      },
    ],
  },
  {
    name: 'Operaciones',
    moduleSlug: 'operaciones',
    href: '/dashboard/operations',
    icon: MODULE_ICONS.operaciones,
    position: 7,
    items: [
      { name: 'Planificador', tabSlug: 'preparte' },
      { name: 'Partes de operaciones', tabSlug: 'dailyreportstable' },
    ],
  },
  {
    name: 'Mantenimiento',
    moduleSlug: 'mantenimiento',
    href: '/dashboard/maintenance',
    icon: MODULE_ICONS.mantenimiento,
    position: 8,
    items: [
      {
        name: 'Gestión',
        tabSlug: 'maint_operaciones',
        // Taller se habilita por sus pasos (no por el padre `maint_taller`, que hereda `bandeja_aprobaciones`: ver `TALLER_VIEW_TABS`).
        visibleWhenAny: [...TALLER_VIEW_TABS],
      },
      { name: 'Sectores', tabSlug: 'workshop_view' },
      { name: 'Nuevo pedido', tabSlug: 'nuevo_pedido' },
      { name: 'Equipos con desvíos', tabSlug: 'equipments_with_deviations' },
    ],
  },
  {
    name: 'Almacenes',
    moduleSlug: 'almacenes',
    href: '/dashboard/warehouse',
    icon: MODULE_ICONS.almacenes,
    position: 9,
    items: [
      { name: 'Stock', tabSlug: 'stock' },
      { name: 'Movimientos', tabSlug: 'movimientos' },
      { name: 'Préstamos', tabSlug: 'prestamos' },
      { name: 'Pedidos', tabSlug: 'pedidos' },
      { name: 'Materiales', tabSlug: 'materiales' },
      // Catálogo de cubiertas: vive en Almacenes pero su permiso sigue siendo `mantenimiento:catalogo_cubiertas`.
      {
        name: 'Cubiertas',
        tabSlug: 'cubiertas',
        visibleWhenAny: [{ moduleSlug: 'mantenimiento', tabSlug: 'catalogo_cubiertas' }],
      },
      { name: 'Depósitos', tabSlug: 'depositos' },
    ],
  },
  {
    name: 'Compras',
    moduleSlug: 'compras',
    href: '/dashboard/purchases',
    icon: MODULE_ICONS.compras,
    position: 10,
    items: [
      { name: 'Solicitudes', tabSlug: 'solicitudes' },
      { name: 'Cotizaciones', tabSlug: 'cotizaciones' },
      { name: 'Órdenes de compra', tabSlug: 'ordenes' },
      { name: 'Recepciones', tabSlug: 'recepciones' },
      { name: 'Facturas', tabSlug: 'facturas' },
      { name: 'Pagos', tabSlug: 'pagos' },
      { name: 'Retenciones', tabSlug: 'retenciones' },
      { name: 'Libro IVA', tabSlug: 'libro-iva' },
      { name: 'Proveedores', tabSlug: 'proveedores' },
    ],
  },
  {
    name: 'Tesorería',
    moduleSlug: 'tesoreria',
    href: '/dashboard/treasury',
    icon: MODULE_ICONS.tesoreria,
    position: 11,
    items: [
      { name: 'Cuentas', tabSlug: 'cuentas' },
      { name: 'Movimientos', tabSlug: 'movimientos' },
      { name: 'Transferencias', tabSlug: 'transferencias' },
      { name: 'Cobranzas', tabSlug: 'cobranzas' },
      { name: 'Cheques', tabSlug: 'cheques' },
      { name: 'Cheques propios', tabSlug: 'cheques-propios' },
      { name: 'Conciliación', tabSlug: 'conciliacion' },
      { name: 'Retenciones sufridas', tabSlug: 'retenciones-sufridas' },
    ],
  },
  {
    name: 'HSE',
    moduleSlug: 'hse',
    href: '/dashboard/hse',
    icon: MODULE_ICONS.hse,
    position: 12,
    items: [
      { name: 'Documentos', tabSlug: 'documentos-hse' },
      { name: 'Capacitaciones', tabSlug: 'capacitaciones' },
      { name: 'Cumplimiento', tabSlug: 'cumplimiento' },
      { name: 'Actas', tabSlug: 'actas' },
    ],
  },
  {
    name: 'Formularios',
    moduleSlug: 'formularios',
    href: '/dashboard/forms',
    icon: MODULE_ICONS.formularios,
    position: 13,
  },
  {
    name: 'Ayuda',
    moduleSlug: 'ayuda',
    href: '/dashboard/help',
    icon: MODULE_ICONS.ayuda,
    position: 14,
    items: [
      { name: 'Tickets', tabSlug: 'tickets', badge: 'support-tickets' },
      // Página propia, fuera del dashboard: se lee al lado de la app sin dos menús (ticket 809).
      { name: 'Manual de uso', tabSlug: 'manual', href: '/manual', newTab: true },
    ],
  },
  {
    name: 'Configuración',
    moduleSlug: 'configuracion',
    href: '/dashboard/configuration',
    icon: MODULE_ICONS.configuracion,
    position: 15,
    items: [
      // Organización no lleva `subTabSlug`: `resolveActiveTab` elige el sub-item cuyo `subTabSlug` coincide con
      // `?subtab=` y, si ninguno coincide, el primero de la tab (Organización). Por eso va ANTES de Usuarios.
      { name: 'Organización', tabSlug: 'general' },
      { name: 'Usuarios y accesos', tabSlug: 'general', subTabSlug: 'users' },
      { name: 'Personal', tabSlug: 'rrhh' },
      { name: 'Flota', tabSlug: 'vehicles' },
      {
        name: 'Taller',
        tabSlug: 'mantenimiento',
        // Plantillas, marcas y tipos de cubiertas se configuran acá pero conservan su permiso de Mantenimiento.
        visibleWhenAny: [
          { moduleSlug: 'mantenimiento', tabSlug: 'plantillas_cubiertas' },
          { moduleSlug: 'mantenimiento', tabSlug: 'marcas_cubiertas' },
          { moduleSlug: 'mantenimiento', tabSlug: 'tipos_cubiertas' },
        ],
      },
      { name: 'Tipos de documento', tabSlug: 'documentos' },
      // Configuración de cada módulo: el ítem no tiene permiso propio en Configuración, se ve con el del módulo.
      // Si la empresa no tiene el módulo (o lo apaga), ese permiso no llega y el ítem no aparece.
      {
        name: 'Comercial',
        tabSlug: 'comercial',
        visibleWhenAny: [{ moduleSlug: 'comercial', tabSlug: 'mensure_units' }],
      },
      {
        name: 'Almacenes',
        tabSlug: 'almacenes',
        visibleWhenAny: [{ moduleSlug: 'almacenes', tabSlug: 'config-almacen' }],
      },
      { name: 'Compras', tabSlug: 'compras', visibleWhenAny: [{ moduleSlug: 'compras', tabSlug: 'config-compras' }] },
      {
        name: 'Tesorería',
        tabSlug: 'tesoreria',
        visibleWhenAny: [{ moduleSlug: 'tesoreria', tabSlug: 'config-tesoreria' }],
      },
    ],
  },
];

/**
 * Iconos por tab, para los sub-items. Son los mismos que usa cada modulo en el label de su
 * `TabsManagerServer`: el precedente manda, para que la tab se vea igual en los dos lados.
 * La clave es `<moduleSlug>:<tabSlug o subTabSlug>` (ver `subLinkKey`) porque hay slugs repetidos entre modulos
 * (`documentos-de-equipos` esta en documentacion y en el detalle del equipo, `vehicles` en
 * equipos y configuracion).
 */
export const SUB_ITEM_ICONS: Record<string, NavIcon> = {
  'configuracion:general': Building2,
  'configuracion:users': ShieldCheck,
  'configuracion:rrhh': Users,
  'configuracion:vehicles': Truck,
  'configuracion:mantenimiento': Wrench,
  'configuracion:documentos': FileType,
  'configuracion:comercial': MODULE_ICONS.comercial,
  'configuracion:almacenes': MODULE_ICONS.almacenes,
  'configuracion:compras': MODULE_ICONS.compras,
  'configuracion:tesoreria': MODULE_ICONS.tesoreria,
  'empleados:employees': Users,
  'empleados:diagrams': GitBranch,
  'equipos:vehicles': Car,
  'equipos:others': Package,
  'equipos:inactive': XCircle,
  'comercial:customers': Users,
  'comercial:service': FileText,
  'comercial:reglas-precio': TrendingUp,
  'comercial:certificaciones': FileSpreadsheet,
  'comercial:facturacion': Receipt,
  'comercial:daily_reports': ClipboardList,
  'documentacion:documentos-de-empleados': Users,
  'documentacion:documentos-de-equipos': Truck,
  'documentacion:documentos-de-empresa': Building2,
  'documentacion:cumplimiento-por-cliente': ShieldCheck,
  'operaciones:preparte': Package,
  'operaciones:dailyreportstable': ClipboardList,
  'mantenimiento:maint_operaciones': ClipboardList,
  'mantenimiento:workshop_view': Building2,
  'mantenimiento:nuevo_pedido': Plus,
  'mantenimiento:equipments_with_deviations': TriangleAlert,
  'almacenes:stock': Layers,
  'almacenes:movimientos': ArrowLeftRight,
  'almacenes:prestamos': HandHelping,
  'almacenes:pedidos': ClipboardList,
  'almacenes:materiales': Package,
  'almacenes:cubiertas': CircleDot,
  'almacenes:depositos': Warehouse,
  'compras:solicitudes': ClipboardList,
  'compras:cotizaciones': FileQuestion,
  'compras:ordenes': FileCheck,
  'compras:recepciones': PackageCheck,
  'compras:facturas': ReceiptText,
  'compras:pagos': Banknote,
  'compras:retenciones': Percent,
  'compras:libro-iva': BookOpenText,
  'compras:proveedores': Truck,
  'tesoreria:cuentas': Landmark,
  'tesoreria:movimientos': ArrowLeftRight,
  'tesoreria:transferencias': Repeat,
  'tesoreria:cobranzas': HandCoins,
  'tesoreria:cheques': WalletCards,
  'tesoreria:cheques-propios': ScrollText,
  'tesoreria:conciliacion': ListChecks,
  'tesoreria:retenciones-sufridas': Percent,
  'hse:documentos-hse': FileText,
  'hse:capacitaciones': GraduationCap,
  'hse:cumplimiento': ListChecks,
  'hse:actas': FileSignature,
  'hse:configuracion-hse': Settings,
  'ayuda:tickets': LifeBuoy,
  'ayuda:manual': BookOpen,
};

/**
 * Sub-items con contador (`moduleSlug:tabSlug`) y el nombre de lo que cuentan (texto accesible del
 * badge). El valor lo calcula `getModuleSectionCounts`.
 */
export const SECTION_COUNTER_LABELS: Record<string, string> = {
  'mantenimiento:maint_operaciones': 'solicitudes por validar y pedidos en el circuito de taller',
  'mantenimiento:equipments_with_deviations': 'equipos con desvíos',
  'almacenes:stock': 'materiales bajo mínimo y lotes por vencer',
  'almacenes:prestamos': 'préstamos abiertos',
  'almacenes:pedidos': 'pedidos pendientes de aprobación',
  'compras:solicitudes': 'solicitudes pendientes de aprobación',
  'compras:ordenes': 'órdenes pendientes de aprobación',
  'compras:recepciones': 'órdenes de compra por recibir',
  'compras:facturas': 'facturas observadas',
  'compras:pagos': 'comprobantes vencidos sin pagar',
  'tesoreria:cobranzas': 'cobros vencidos',
  'tesoreria:cheques': 'cheques por vencer o vencidos para depositar',
  'tesoreria:cheques-propios': 'débitos pendientes de confirmar',
  'tesoreria:conciliacion': 'líneas de extracto pendientes de conciliar',
};

/** Módulos que tienen al menos un sub-item con contador. */
export const SECTION_COUNTER_MODULES: ReadonlySet<string> = new Set(
  Object.keys(SECTION_COUNTER_LABELS).map((key) => key.split(':')[0])
);

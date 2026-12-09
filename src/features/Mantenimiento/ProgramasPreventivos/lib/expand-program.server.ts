import 'server-only';

import type { MaintenanceResourceKind } from '@/features/Mantenimiento/shared/maintenance-resource';
import type { Prisma } from '@/generated/prisma/client';
import { programAppliesTo } from '../schemas/preventive-programs';

type ProgramClient = Pick<Prisma.TransactionClient, 'maintenance_preventive_programs'>;

/** Una tarea del programa ya expandida: los grupos se abren en sus tareas activas. */
export interface ExpandedProgramTask {
  repairTypeId: string;
  /** Grupo del que salió la tarea, o null si el programa la tiene suelta. */
  groupId: string | null;
}

export interface ExpandedProgram {
  id: string;
  name: string;
  tasks: ExpandedProgramTask[];
}

/**
 * Lee un programa preventivo de la empresa y lo abre en tareas, en el orden en que se cargó.
 *
 * Un grupo entra con todas sus tareas activas, marcadas con el grupo para que el taller vea el
 * mismo origen que en la carga manual. Una tarea que aparece en dos lugares entra una sola vez,
 * con el primer origen. Devuelve `null` si el programa no existe, está inactivo o no aplica al
 * tipo de recurso; lanza si quedó sin ninguna tarea activa.
 */
export async function expandPreventiveProgram(
  client: ProgramClient,
  programId: string,
  companyId: string,
  resourceKind: MaintenanceResourceKind
): Promise<ExpandedProgram | null> {
  const program = await client.maintenance_preventive_programs.findFirst({
    where: { id: programId, company_id: companyId, is_active: true },
    select: {
      id: true,
      name: true,
      applies_to: true,
      items: {
        orderBy: { sort_order: 'asc' },
        select: {
          repair_type: { select: { id: true, is_active: true } },
          group: {
            select: {
              id: true,
              is_active: true,
              maintenance_group_type_of_repairs: {
                orderBy: { created_at: 'asc' },
                select: { types_of_repairs: { select: { id: true, is_active: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!program || !programAppliesTo(program.applies_to, resourceKind)) return null;

  const seen = new Set<string>();
  const tasks: ExpandedProgramTask[] = [];
  const push = (repairTypeId: string, groupId: string | null) => {
    if (seen.has(repairTypeId)) return;
    seen.add(repairTypeId);
    tasks.push({ repairTypeId, groupId });
  };

  for (const item of program.items) {
    if (item.repair_type?.is_active) push(item.repair_type.id, null);
    if (item.group?.is_active) {
      for (const link of item.group.maintenance_group_type_of_repairs) {
        if (link.types_of_repairs.is_active) push(link.types_of_repairs.id, item.group.id);
      }
    }
  }

  if (tasks.length === 0) {
    throw new Error(`El programa "${program.name}" no tiene tareas activas`);
  }

  return { id: program.id, name: program.name, tasks };
}

type ItemsClient = Pick<Prisma.TransactionClient, 'maintenance_request_items' | 'maintenance_order_items'>;

/** Carga las tareas del programa como ítems de la solicitud (`approved` si ya nace aprobada). */
export async function createPreventiveRequestItems(
  client: ItemsClient,
  input: { requestId: string; companyId: string; tasks: ExpandedProgramTask[]; approved: boolean }
) {
  await client.maintenance_request_items.createMany({
    data: input.tasks.map((task) => ({
      maintenance_request_id: input.requestId,
      company_id: input.companyId,
      checklist_deviation_id: null,
      repair_type_id: task.repairTypeId,
      maintenance_group_id: task.groupId,
      images: [],
      status: input.approved ? 'approved' : 'pending',
    })),
  });
}

/**
 * Pasa los ítems de la solicitud al pedido, colgados de los originales para conservar la
 * trazabilidad y el grupo de origen. Mismo criterio que la carga manual aprobada en el acto.
 */
export async function copyRequestItemsToOrder(
  client: ItemsClient,
  input: { requestId: string; orderId: string; companyId: string }
): Promise<number> {
  const requestItems = await client.maintenance_request_items.findMany({
    where: { maintenance_request_id: input.requestId, company_id: input.companyId },
    select: {
      id: true,
      repair_type_id: true,
      description: true,
      free_text: true,
      images: true,
      maintenance_group_id: true,
    },
  });
  if (requestItems.length === 0) return 0;

  await client.maintenance_order_items.createMany({
    data: requestItems.map((item) => ({
      maintenance_order_id: input.orderId,
      company_id: input.companyId,
      maintenance_request_item_id: item.id,
      repair_type_id: item.repair_type_id,
      description: item.description ?? item.free_text ?? null,
      images: item.images,
      maintenance_group_id: item.maintenance_group_id,
    })),
  });
  return requestItems.length;
}

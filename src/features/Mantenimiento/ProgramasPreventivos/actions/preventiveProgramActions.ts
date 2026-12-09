'use server';

import { Logger } from '@/lib/logger';
import { prisma } from '@/shared/lib/prisma';
import { withCompany } from '@/shared/lib/prisma-tenant';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import moment from 'moment';
import { z } from 'zod';
import { ConfigPermissionError, failureMessage, requireConfigPermission } from '../../TiposReparaciones/lib/access';
import { getDiagnosticRepairTypeId } from '../../utils/diagnostic-repair-type';
import {
  preventiveProgramInputSchema,
  preventiveProgramItemsDeltaSchema,
  preventiveProgramItemsSchema,
  uuidSchema,
  type PreventiveProgramInput,
  type PreventiveProgramItems,
  type PreventiveProgramItemsDelta,
} from '../schemas/preventive-programs';

const logger = new Logger('Mantenimiento/ProgramasPreventivos');

/** Rechazos esperados que se le pueden mostrar al usuario tal cual. */
class ProgramRejection extends Error {}

function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? 'Los datos enviados son inválidos';
  if (error instanceof ProgramRejection) return error.message;
  // Nombre repetido: unique (company_id, name).
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
    return 'Ya existe un programa con ese nombre';
  }
  return failureMessage(error, 'Error inesperado');
}

const PROGRAM_SELECT = {
  id: true,
  name: true,
  description: true,
  applies_to: true,
  is_active: true,
  created_at: true,
  items: {
    select: { repair_type_id: true, group_id: true },
    orderBy: { sort_order: 'asc' as const },
  },
  _count: { select: { maintenance_requests: true } },
};

/** Perímetro: tareas y grupos llegan del formulario y tienen que ser de la empresa activa. */
async function filterOwnTargets(items: PreventiveProgramItems, companyId: string): Promise<PreventiveProgramItems> {
  const [types, groups] = await Promise.all([
    items.repairTypeIds.length
      ? prisma.types_of_repairs.findMany({
          where: withCompany({ id: { in: items.repairTypeIds } }, companyId),
          select: { id: true },
        })
      : [],
    items.groupIds.length
      ? prisma.maintenance_request_groups.findMany({
          where: withCompany({ id: { in: items.groupIds } }, companyId),
          select: { id: true },
        })
      : [],
  ]);
  const ownTypes = new Set(types.map((t) => t.id));
  const ownGroups = new Set(groups.map((g) => g.id));
  return {
    repairTypeIds: items.repairTypeIds.filter((id) => ownTypes.has(id)),
    groupIds: items.groupIds.filter((id) => ownGroups.has(id)),
  };
}

async function assertProgramInCompany(programId: string, companyId: string): Promise<void> {
  const program = await prisma.maintenance_preventive_programs.findFirst({
    where: { id: programId, company_id: companyId },
    select: { id: true },
  });
  if (!program) throw new ProgramRejection('El programa no pertenece a la empresa activa');
}

/** Crea un programa con sus tareas y grupos. */
export async function createPreventiveProgramAction(
  rawProgram: PreventiveProgramInput,
  rawItems: PreventiveProgramItems
) {
  try {
    await requireConfigPermission('preventive_programs', 'create');
    const program = preventiveProgramInputSchema.parse(rawProgram);
    const companyId = await getActiveCompanyId();
    const items = await filterOwnTargets(preventiveProgramItemsSchema.parse(rawItems), companyId);
    if (items.repairTypeIds.length + items.groupIds.length === 0) {
      throw new ProgramRejection('Elegí al menos una tarea o un grupo');
    }

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.maintenance_preventive_programs.create({
        data: {
          name: program.name,
          description: program.description || null,
          applies_to: program.applies_to,
          is_active: program.is_active,
          company_id: companyId,
        },
        select: { id: true },
      });
      await tx.maintenance_preventive_program_items.createMany({
        data: [
          ...items.groupIds.map((group_id, index) => ({
            program_id: row.id,
            group_id,
            sort_order: index,
            company_id: companyId,
          })),
          ...items.repairTypeIds.map((repair_type_id, index) => ({
            program_id: row.id,
            repair_type_id,
            sort_order: items.groupIds.length + index,
            company_id: companyId,
          })),
        ],
      });
      return row;
    });

    logger.info('Programa preventivo creado', { data: { programId: created.id } });
    return { id: created.id, error: null };
  } catch (error) {
    logger.error('Error al crear el programa preventivo', { data: { error } });
    return { id: null, error: errorMessage(error) };
  }
}

/**
 * Actualiza el programa. Tareas y grupos viajan como altas y bajas explícitas respecto de lo que
 * el formulario leyó de la base al abrirlo: lo que no figura en ninguna lista no se toca.
 */
export async function updatePreventiveProgramAction(
  programId: string,
  rawProgram: PreventiveProgramInput,
  rawDelta: PreventiveProgramItemsDelta
) {
  try {
    await requireConfigPermission('preventive_programs', 'update');
    uuidSchema.parse(programId);
    const program = preventiveProgramInputSchema.parse(rawProgram);
    const delta = preventiveProgramItemsDeltaSchema.parse(rawDelta);
    const companyId = await getActiveCompanyId();
    await assertProgramInCompany(programId, companyId);
    const toAdd = await filterOwnTargets(
      { repairTypeIds: delta.repairTypes.add, groupIds: delta.groups.add },
      companyId
    );

    const result = await prisma.$transaction(async (tx) => {
      await tx.maintenance_preventive_programs.update({
        where: { id: programId, company_id: companyId },
        data: {
          name: program.name,
          description: program.description || null,
          applies_to: program.applies_to,
          is_active: program.is_active,
          updated_at: moment().toDate(),
        },
      });

      let removed = 0;
      if (delta.repairTypes.remove.length) {
        removed += (
          await tx.maintenance_preventive_program_items.deleteMany({
            where: { program_id: programId, repair_type_id: { in: delta.repairTypes.remove } },
          })
        ).count;
      }
      if (delta.groups.remove.length) {
        removed += (
          await tx.maintenance_preventive_program_items.deleteMany({
            where: { program_id: programId, group_id: { in: delta.groups.remove } },
          })
        ).count;
      }

      const last = await tx.maintenance_preventive_program_items.aggregate({
        where: { program_id: programId },
        _max: { sort_order: true },
      });
      const base = (last._max.sort_order ?? -1) + 1;
      const added = (
        await tx.maintenance_preventive_program_items.createMany({
          data: [
            ...toAdd.groupIds.map((group_id, index) => ({
              program_id: programId,
              group_id,
              sort_order: base + index,
              company_id: companyId,
            })),
            ...toAdd.repairTypeIds.map((repair_type_id, index) => ({
              program_id: programId,
              repair_type_id,
              sort_order: base + toAdd.groupIds.length + index,
              company_id: companyId,
            })),
          ],
          skipDuplicates: true,
        })
      ).count;

      const remaining = await tx.maintenance_preventive_program_items.count({ where: { program_id: programId } });
      if (remaining === 0) throw new ProgramRejection('El programa tiene que tener al menos una tarea o un grupo');

      return { added, removed };
    });

    return { ...result, error: null };
  } catch (error) {
    logger.error('Error al actualizar el programa preventivo', { data: { error, programId } });
    return { added: 0, removed: 0, error: errorMessage(error) };
  }
}

/** Borra un programa que nunca se usó. Si ya generó pedidos, se desactiva en vez de borrarse. */
export async function deletePreventiveProgramAction(programId: string) {
  try {
    await requireConfigPermission('preventive_programs', 'delete');
    uuidSchema.parse(programId);
    const companyId = await getActiveCompanyId();
    await assertProgramInCompany(programId, companyId);

    const used = await prisma.maintenance_requests.count({
      where: { preventive_program_id: programId, company_id: companyId },
    });
    if (used > 0) {
      const pedidos = used === 1 ? '1 pedido' : `${used} pedidos`;
      throw new ProgramRejection(`Ya se usó en ${pedidos}. Se puede desactivar, pero no borrar.`);
    }

    await prisma.maintenance_preventive_programs.delete({ where: { id: programId, company_id: companyId } });
    logger.info('Programa preventivo borrado', { data: { programId } });
    return { ok: true as const, error: null };
  } catch (error) {
    logger.error('Error al borrar el programa preventivo', { data: { error, programId } });
    return { ok: false as const, error: errorMessage(error) };
  }
}

/** Programas de la empresa activa (activos e inactivos) con sus tareas y grupos. Exige `view`. */
export async function fetchPreventiveProgramsAction() {
  try {
    await requireConfigPermission('preventive_programs', 'view');
    const companyId = await getActiveCompanyId();
    const programs = await prisma.maintenance_preventive_programs.findMany({
      where: { company_id: companyId },
      select: PROGRAM_SELECT,
      orderBy: [{ is_active: 'desc' }, { name: 'asc' }],
    });
    return { programs, error: null, forbidden: false };
  } catch (error) {
    logger.error('Error al obtener los programas preventivos', { data: { error } });
    return { programs: [], error: errorMessage(error), forbidden: error instanceof ConfigPermissionError };
  }
}
export type PreventiveProgramRow = Awaited<ReturnType<typeof fetchPreventiveProgramsAction>>['programs'][number];

/** Programa puntual leído de la base al abrir el formulario: es la base de las altas y bajas. */
export async function fetchPreventiveProgramByIdAction(programId: string) {
  try {
    await requireConfigPermission('preventive_programs', 'view');
    uuidSchema.parse(programId);
    const companyId = await getActiveCompanyId();
    const program = await prisma.maintenance_preventive_programs.findFirst({
      where: { id: programId, company_id: companyId },
      select: PROGRAM_SELECT,
    });
    return { program, error: program ? null : 'El programa no existe' };
  } catch (error) {
    logger.error('Error al obtener el programa preventivo', { data: { error, programId } });
    return { program: null, error: errorMessage(error) };
  }
}

/** Tareas (tipos de reparación) y grupos de la empresa para armar los programas. */
export async function fetchPreventiveProgramCatalogAction() {
  try {
    await requireConfigPermission('preventive_programs', 'view');
    const companyId = await getActiveCompanyId();
    const [repairTypes, groups] = await Promise.all([
      prisma.types_of_repairs.findMany({
        where: withCompany({ id: { not: getDiagnosticRepairTypeId(companyId) } }, companyId),
        select: { id: true, name: true, is_active: true },
        orderBy: { name: 'asc' },
      }),
      prisma.maintenance_request_groups.findMany({
        where: { company_id: companyId },
        select: {
          id: true,
          name: true,
          is_active: true,
          _count: { select: { maintenance_group_type_of_repairs: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);
    return { repairTypes, groups, error: null, forbidden: false };
  } catch (error) {
    logger.error('Error al obtener tareas y grupos para los programas', { data: { error } });
    return {
      repairTypes: [],
      groups: [],
      error: errorMessage(error),
      forbidden: error instanceof ConfigPermissionError,
    };
  }
}
export type PreventiveProgramCatalog = Awaited<ReturnType<typeof fetchPreventiveProgramCatalogAction>>;

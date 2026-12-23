'use server';

import { Logger } from '@/lib/logger';
import { prisma } from '@/shared/lib/prisma';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { configPermissionError } from '../../lib/config-access.server';
import { covenantScope, guildReadScope } from '../lib/cct-scope';
import type { CctMutationResult } from './types';

const logger = new Logger('features/Empresa/CCT/covenants');

const covenantInputSchema = z.object({
  name: z.string().trim().min(2, 'El nombre del convenio debe tener al menos 2 caracteres'),
  guild_id: z.string().uuid('Sindicato inválido'),
});

/**
 * Alta de convenio dentro de un sindicato.
 *
 * El sindicato tiene que ser legible por la empresa activa (propio o global) y el nombre del
 * convenio no puede repetirse **dentro de ese sindicato**: el mismo número en otro sindicato
 * es válido (ticket 616).
 */
export async function createCovenant(input: { name: string; guild_id: string }): Promise<CctMutationResult> {
  const denied = await configPermissionError('convenios', 'create');
  if (denied) return { ok: false, error: denied };

  const parsed = covenantInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  try {
    const companyId = await getActiveCompanyId();
    const { name, guild_id } = parsed.data;

    const guild = await prisma.guild.findFirst({
      where: { id: guild_id, ...guildReadScope(companyId) },
      select: { id: true },
    });
    if (!guild) return { ok: false, error: 'El sindicato no existe.' };

    const existing = await prisma.covenant.findFirst({
      where: { ...covenantScope(companyId), guild_id, name: { equals: name, mode: 'insensitive' } },
      select: { name: true },
    });
    if (existing) return { ok: false, error: `Ya existe el convenio "${existing.name}" en este sindicato.` };

    const created = await prisma.covenant.create({
      data: { name, guild_id, ...covenantScope(companyId) },
      select: { id: true },
    });

    revalidatePath('/dashboard/configuration');
    return { ok: true, id: created.id };
  } catch (error) {
    logger.error('Error al crear convenio', { data: { error } });
    return { ok: false, error: 'No se pudo crear el convenio. Intente nuevamente.' };
  }
}

/** Cuántos nombres se listan de cada cosa que usa el convenio; el resto se cuenta. */
const USAGE_PREVIEW = 5;

export interface CovenantUsage {
  employees: { total: number; items: { id: string; name: string; file: string; isActive: boolean }[] };
  documentTypes: { total: number; items: { id: string; name: string; applies: string }[] };
}

/**
 * Qué usa un convenio: empleados con ese convenio o con una de sus categorías (activos o dados de baja) y tipos de
 * documento cuyas condiciones lo nombren a él o a sus categorías. Con algo de esto no se puede borrar.
 */
async function readCovenantUsage(
  covenant: { id: string; category: { id: string }[] },
  companyId: string
): Promise<CovenantUsage> {
  const categoryIds = covenant.category.map((category) => category.id);
  const linkedIds = [covenant.id, ...categoryIds];
  const employeesWhere = {
    company_id: companyId,
    OR: [
      { covenants_id: covenant.id },
      { category_id: { in: categoryIds } },
      { category_employee: { some: { category_id: { in: categoryIds } } } },
    ],
  };

  const [total, employees, documentTypes] = await Promise.all([
    prisma.employees.count({ where: employeesWhere }),
    prisma.employees.findMany({
      where: employeesWhere,
      select: { id: true, firstname: true, lastname: true, file: true, is_active: true },
      orderBy: [{ is_active: 'desc' }, { lastname: 'asc' }, { firstname: 'asc' }],
      take: USAGE_PREVIEW,
    }),
    // `conditions` es jsonb[]: cada condición guarda los ids elegidos en `ids`.
    prisma.$queryRaw<{ id: string; name: string; applies: string }[]>`
      SELECT dt.id::text AS id, dt.name, dt.applies::text AS applies
      FROM document_types dt
      WHERE (dt.company_id = ${companyId}::uuid OR dt.company_id IS NULL)
        AND EXISTS (
          SELECT 1 FROM unnest(dt.conditions) AS c
          WHERE c->>'property_key' IN ('covenant', 'category') AND (c->'ids') ?| ${linkedIds}::text[]
        )
      ORDER BY dt.name
    `,
  ]);

  return {
    employees: {
      total,
      items: employees.map((employee) => ({
        id: employee.id,
        name: `${employee.lastname} ${employee.firstname}`,
        file: employee.file,
        isActive: employee.is_active !== false,
      })),
    },
    documentTypes: { total: documentTypes.length, items: documentTypes.slice(0, USAGE_PREVIEW) },
  };
}

function findOwnCovenant(id: string, companyId: string) {
  return prisma.covenant.findFirst({
    where: { id, ...covenantScope(companyId) },
    select: { id: true, name: true, category: { select: { id: true } } },
  });
}

/** Lo que hay que saber antes de borrar un convenio: qué lo usa y cuántas categorías se van con él. */
export async function getCovenantDeletionInfo(
  id: string
): Promise<{ ok: true; usage: CovenantUsage; categories: number } | { ok: false; error: string }> {
  const denied = await configPermissionError('convenios', 'delete');
  if (denied) return { ok: false, error: denied };
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: 'Convenio inválido' };

  try {
    const companyId = await getActiveCompanyId();
    const covenant = await findOwnCovenant(id, companyId);
    if (!covenant) return { ok: false, error: 'El convenio ya no existe.' };
    return { ok: true, usage: await readCovenantUsage(covenant, companyId), categories: covenant.category.length };
  } catch (error) {
    logger.error('Error al revisar el uso del convenio', { data: { error, id } });
    return { ok: false, error: 'No se pudo revisar si el convenio está en uso.' };
  }
}

/** Baja de un convenio sin uso. Sus categorías se borran con él (cascada). Vuelve a revisar el uso antes de borrar. */
export async function deleteCovenant(id: string): Promise<CctMutationResult> {
  const denied = await configPermissionError('convenios', 'delete');
  if (denied) return { ok: false, error: denied };
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: 'Convenio inválido' };

  try {
    const companyId = await getActiveCompanyId();
    const covenant = await findOwnCovenant(id, companyId);
    if (!covenant) return { ok: false, error: 'El convenio ya no existe.' };

    const usage = await readCovenantUsage(covenant, companyId);
    if (usage.employees.total > 0 || usage.documentTypes.total > 0) {
      return { ok: false, error: 'El convenio empezó a usarse y no se puede eliminar.' };
    }

    await prisma.covenant.delete({ where: { id: covenant.id } });
    logger.info('Convenio eliminado', { data: { id: covenant.id, categories: covenant.category.length } });

    revalidatePath('/dashboard/configuration');
    return { ok: true, id: covenant.id };
  } catch (error) {
    logger.error('Error al eliminar convenio', { data: { error, id } });
    return { ok: false, error: 'No se pudo eliminar el convenio. Intente nuevamente.' };
  }
}

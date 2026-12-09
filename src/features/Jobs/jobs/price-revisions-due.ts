import 'server-only';

import { currentRevision, groupByItem } from '@/features/Empresa/Clientes/lib/price-at';
import { syncCurrentPrice } from '@/features/Empresa/Clientes/lib/price-revision-writer';
import { argentinaDate } from '@/shared/lib/argentina-time';
import { fromDateOnly } from '@/shared/lib/date-only';
import { prisma } from '@/shared/lib/prisma';
import { runJobForEachCompany } from '../lib/per-company';
import type { JobSummary } from '../lib/types';

/**
 * Job diario de las 00:05 (hora argentina) — `GET /api/jobs/price-revisions-due`.
 *
 * Un precio cargado con vigencia futura (a mano o por una regla de precio) queda guardado en el
 * historial sin tocar `service_items.item_price`. Este job lo activa el día que empieza a regir:
 * por cada ítem cuya revisión vigente ya no es la que corresponde a hoy, la marca `is_current` y
 * copia su precio al ítem (`syncCurrentPrice`, el mismo escritor que usan las acciones).
 *
 * Las certificaciones no dependen de este job (cobran cada parte al precio de su fecha leyendo el
 * historial); lo necesitan las pantallas y los partes, que muestran el precio de hoy.
 *
 * **Idempotencia.** Clave `<company_id>:<fecha AR>` en `jobs_runs`, y el trabajo en sí también lo
 * es: una segunda pasada encuentra todo al día y no escribe nada.
 */
const JOB = 'price-revisions-due' as const;

export async function runPriceRevisionsDueJob(deps: { date?: string } = {}): Promise<JobSummary> {
  const date = deps.date ?? argentinaDate();
  const day = fromDateOnly(date);
  if (!day) throw new Error(`Fecha inválida: ${date}`);

  return runJobForEachCompany({
    job: JOB,
    date,
    work: async (company) => {
      // La vigente de cada ítem más todo lo que ya empezó a regir: alcanza para decidir cuál toca hoy.
      const revisions = await prisma.service_item_price_revisions.findMany({
        where: { company_id: company.id, OR: [{ is_current: true }, { valid_from: { lte: day } }] },
        select: { id: true, service_item_id: true, price: true, valid_from: true, created_at: true, is_current: true },
      });

      const due: string[] = [];
      for (const [itemId, list] of groupByItem(revisions)) {
        const target = currentRevision(list, date);
        if (target && !target.is_current) due.push(itemId);
      }

      if (due.length === 0) return { reason: 'sin precios para activar', metadata: { activated: 0 } };

      for (const itemId of due) {
        await prisma.$transaction((tx) => syncCurrentPrice(tx, itemId, date));
      }

      return {
        reason: `${due.length} ${due.length === 1 ? 'precio activado' : 'precios activados'}`,
        metadata: { activated: due.length, items: due },
      };
    },
  });
}

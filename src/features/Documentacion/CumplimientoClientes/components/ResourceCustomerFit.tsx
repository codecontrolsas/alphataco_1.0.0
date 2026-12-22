import { getReviewAccess } from '@/features/Documentacion/ControlDocumental/lib/review-access.server';
import { Logger } from '@/lib/logger';
import { cn } from '@/lib/utils';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { getVisibleFitKinds, loadResourceCustomerFits } from '../lib/customer-compliance.server';
import type { FitResourceKind } from '../lib/customer-fit';
import { FitCellDetail } from './FitCellDetail';

const logger = new Logger('features/Documentacion/CumplimientoClientes/ResourceCustomerFit');

/**
 * En la ficha de una persona o un equipo: su estado frente a cada cliente al que está afectado (puede cumplir para uno y
 * no para otro). Sin permiso de documentación, sin afectaciones o si falla el cálculo, no muestra nada: es información
 * extra de la cabecera, no debe romperla.
 */
export async function ResourceCustomerFit({
  kind,
  resourceId,
  framed = false,
}: {
  kind: FitResourceKind;
  resourceId: string;
  /** Con tarjeta propia, para cuando no va dentro de la cabecera. */
  framed?: boolean;
}) {
  const kinds = await getVisibleFitKinds();
  if (!kinds.includes(kind)) return null;
  try {
    const [{ typeNames, fits, hasControl }, access] = await Promise.all([
      getActiveCompanyId().then((companyId) => loadResourceCustomerFits(companyId, kind, resourceId)),
      getReviewAccess(kind),
    ]);
    if (fits.length === 0) return null;
    return (
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm',
          framed ? 'bg-card rounded-xl border px-5 py-3' : 'pt-1'
        )}
      >
        <span className="text-muted-foreground">Por cliente:</span>
        {fits.map((f) => (
          <span key={f.customerId} className="inline-flex max-w-full flex-wrap items-center gap-1.5">
            <span className="max-w-48 truncate">{f.name}</span>
            <FitCellDetail
              cell={f.cell}
              typeNames={typeNames}
              label={f.name}
              review={hasControl && access.canView ? { kind, resourceId, customerId: f.customerId } : undefined}
            />
          </span>
        ))}
      </div>
    );
  } catch (error) {
    logger.warn('No se pudo calcular el estado por cliente', { data: { error, kind, resourceId } });
    return null;
  }
}

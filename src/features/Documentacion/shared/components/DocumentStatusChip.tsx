import { Badge } from '@/components/ui/badge';
import type { DocumentSummary } from '../compliance/summary';
import { resolveDocumentStatus, summaryBreakdown } from '../lib/document-status-summary';
import { DOCUMENT_STATUS_UI, TONE_TO_BADGE } from '../lib/document-status-ui';
import { ComplianceRing } from './dossier/ComplianceRing';

interface DocumentStatusChipProps {
  /** Estado guardado del recurso (`status`). */
  status: string | null | undefined;
  /** Conteo de documentos; sin él (sin permiso o cargando) solo se muestra el estado guardado. */
  summary?: DocumentSummary | null;
  /** El usuario no ve todos los documentos: el estado es el guardado y el conteo se aclara. */
  partial?: boolean;
}

/**
 * Estado documental del recurso en la cabecera de su ficha: chip con tono del sistema y, si hay conteo,
 * anillo y "N de M obligatorios al día" más el resto por estado. Los números cierran: al día + vencidos +
 * faltantes + rechazados + en revisión = M ("vencen pronto" es parte de los que están al día y va entre
 * paréntesis). Devuelve un fragmento para entrar en la fila de insignias de la cabecera.
 */
export function DocumentStatusChip({ status, summary, partial = false }: DocumentStatusChipProps) {
  const key = resolveDocumentStatus(status, summary, partial);
  if (!key) return null;

  const ui = DOCUMENT_STATUS_UI[key];
  const Icon = ui.icon;
  const rest = summary ? summaryBreakdown(summary) : [];

  return (
    <>
      <Badge variant={TONE_TO_BADGE[ui.tone]}>
        <Icon aria-hidden="true" />
        {ui.label}
      </Badge>
      {summary && summary.applicable > 0 && (
        <span className="flex items-center gap-2">
          <ComplianceRing valid={summary.valid} applicable={summary.applicable} tone={ui.tone} />
          <span className="text-muted-foreground text-sm">
            <span className="text-foreground font-mono font-semibold tabular-nums">
              {summary.valid} de {summary.applicable}
            </span>{' '}
            obligatorios al día
            {summary.expiringSoon > 0 && (
              <span>
                {' '}
                ({summary.expiringSoon} {summary.expiringSoon === 1 ? 'vence' : 'vencen'} pronto)
              </span>
            )}
            {rest.length > 0 && <span> · {rest.join(' · ')}</span>}
            {partial && <span> · de los que podés ver</span>}
          </span>
        </span>
      )}
    </>
  );
}

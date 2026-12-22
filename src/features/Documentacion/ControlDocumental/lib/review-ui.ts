import type { StatusUi } from '@/features/Mantenimiento/lib/status-presentation';
import { formatArgentinaDay } from '@/shared/lib/argentina-time';
import { AlertCircle, CheckCircle2, CircleDashed, Clock, Send, XCircle } from 'lucide-react';
import type { ReviewInfo, ReviewItemState } from './review-items.server';

/** Cómo se lee el estado de un documento para un cliente. */
export const REVIEW_STATE_UI: Record<ReviewItemState, StatusUi> = {
  sin_presentar: { label: 'Sin presentar', tone: 'neutral', icon: CircleDashed },
  presentado: { label: 'Presentado', tone: 'info', icon: Send },
  aprobado: { label: 'Aprobado', tone: 'ok', icon: CheckCircle2 },
  rechazado: { label: 'Rechazado', tone: 'danger', icon: XCircle },
  faltante: { label: 'Falta cargar', tone: 'neutral', icon: Clock },
  vencido: { label: 'Vencido', tone: 'warn', icon: AlertCircle },
};

/** Se puede decidir sobre lo que está cargado. Lo vencido hay que renovarlo primero. */
export function isReviewable(state: ReviewItemState): boolean {
  return state !== 'faltante' && state !== 'vencido';
}

/** Quién hizo el último paso, cuándo y a quién se presentó. */
export function reviewTrail(state: ReviewItemState, review: ReviewInfo | null): string | null {
  if (!review) return null;
  const day = review.at ? formatArgentinaDay(review.at) : null;
  if (review.onActivation) return `Aprobado al encender el control${day ? `, ${day}` : ''}`;
  const who = [review.byName, day].filter(Boolean).join(', ');
  const verb = state === 'aprobado' ? 'Aprobó' : state === 'rechazado' ? 'Rechazó' : 'Presentó';
  const target = review.presentedTo ? ` · Presentado a ${review.presentedTo}` : '';
  return who ? `${verb} ${who}${target}` : target.replace(' · ', '') || null;
}

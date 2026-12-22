import type { StatusTone } from '@/features/Mantenimiento/lib/status-presentation';
import { cn } from '@/lib/utils';
import { compliancePercent } from '../../compliance/summary';

const ARC: Partial<Record<StatusTone, string>> = {
  ok: 'stroke-ok',
  warn: 'stroke-warn',
  danger: 'stroke-danger',
};

const SIZES = {
  sm: { box: 'size-12', text: 'text-xs' },
  lg: { box: 'size-24', text: 'text-xl' },
} as const;

interface ComplianceRingProps {
  valid: number;
  applicable: number;
  tone: StatusTone;
  size?: keyof typeof SIZES;
}

/** Anillo de completitud del legajo. El porcentaje es texto real; el dibujo es decorativo. */
export function ComplianceRing({ valid, applicable, tone, size = 'sm' }: ComplianceRingProps) {
  const percent = compliancePercent({ valid, applicable });
  const { box, text } = SIZES[size];
  return (
    <div className={cn('relative grid shrink-0 place-items-center', box)}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="none" strokeWidth="4" className="stroke-muted" />
        {percent !== null && percent > 0 && (
          <circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${percent} 100`}
            className={ARC[tone] ?? 'stroke-muted-foreground'}
          />
        )}
      </svg>
      <span className={cn('relative font-mono font-semibold tabular-nums', text)}>
        {percent === null ? '-' : `${percent}%`}
      </span>
    </div>
  );
}

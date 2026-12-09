import { Badge } from '@/components/ui/badge';
import {
  PREVENTIVE_TYPES,
  PREVENTIVE_TYPE_DESCRIPTIONS,
  PREVENTIVE_TYPE_ICONS,
  type PreventiveType,
} from '@/features/Mantenimiento/shared/preventive-maintenance';
import { Shield } from 'lucide-react';

export interface PreventiveTask {
  id: string;
  name: string;
  groupName?: string | null;
}

interface PreventiveInfoCardProps {
  preventiveType: string;
  className?: string;
  showDescription?: boolean;
  /** Tareas que generó el programa preventivo (pedidos nuevos). Los pedidos viejos no las tienen. */
  tasks?: PreventiveTask[];
}

export function PreventiveInfoCard({
  preventiveType,
  className,
  showDescription = true,
  tasks,
}: PreventiveInfoCardProps) {
  const typeKey = preventiveType as PreventiveType;
  const label = PREVENTIVE_TYPES[typeKey] ?? preventiveType;
  const description = PREVENTIVE_TYPE_DESCRIPTIONS[typeKey];
  const Icon = PREVENTIVE_TYPE_ICONS[typeKey];
  const hasTasks = !!tasks && tasks.length > 0;

  return (
    <div className={`space-y-2 p-4 bg-muted/50 rounded-lg ${className ?? ''}`}>
      <h4 className="font-medium text-sm flex items-center gap-1.5">
        <Shield className="h-4 w-4" aria-hidden="true" />
        Mantenimiento Preventivo
      </h4>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="gap-1.5">
          {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
          {label}
        </Badge>
        {hasTasks && (
          <span className="text-muted-foreground text-xs tabular-nums">
            {tasks.length} {tasks.length === 1 ? 'tarea' : 'tareas'}
          </span>
        )}
      </div>
      {showDescription && description && <p className="text-sm text-muted-foreground">{description}</p>}
      {hasTasks && (
        <ul className="divide-border bg-background divide-y rounded-md border text-sm">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0 truncate">{task.name}</span>
              {task.groupName && (
                <Badge variant="outline" className="shrink-0 font-normal">
                  {task.groupName}
                </Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

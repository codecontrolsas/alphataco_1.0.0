import type { MaintenanceResourceKind } from '@/features/Mantenimiento/shared/maintenance-resource';
import { Boxes, Truck } from 'lucide-react';
import { ResourceKindCard } from './SelectableCard';

interface StepResourceProps {
  isOtherEquipment: boolean;
  onChangeKind: (kind: MaintenanceResourceKind) => void;
}

/**
 * Paso "Recurso" (ticket 596): define si el pedido es para un equipo o para un equipamiento —
 * y con eso, qué lista el selector del paso siguiente.
 *
 * Las dos palabras son casi homógrafas y no se distinguen solas: cada opción lleva una línea
 * con ejemplos concretos, que es lo que hace elegible la tarjeta.
 */
export function StepResource({ isOtherEquipment, onChangeKind }: StepResourceProps) {
  return (
    <div role="radiogroup" aria-label="¿Para quién es el pedido?" className="grid max-w-2xl gap-3 sm:grid-cols-2">
      <ResourceKindCard
        kind="vehicle"
        icon={Truck}
        title="Equipo"
        description="Vehículos con dominio y kilometraje."
        size="lg"
        selected={!isOtherEquipment}
        onSelect={onChangeKind}
      />
      <ResourceKindCard
        kind="other_equipment"
        icon={Boxes}
        title="Equipamiento"
        description="Contenedores, piletas, trailers. Sin dominio, se miden con horómetro."
        size="lg"
        selected={isOtherEquipment}
        onSelect={onChangeKind}
      />
    </div>
  );
}

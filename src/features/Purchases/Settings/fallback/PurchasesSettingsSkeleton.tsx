import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Carga de Configuración de Compras: rubros y conceptos en dos columnas, regímenes debajo. */
export function PurchasesSettingsSkeleton() {
  const block = (rows: number) => (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </CardContent>
    </Card>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {block(5)}
        {block(3)}
      </div>
      {block(4)}
    </div>
  );
}

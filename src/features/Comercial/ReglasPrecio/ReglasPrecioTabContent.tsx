import { Card } from '@/components/ui/card';
import {
  getContractOptionsForRules,
  getPriceUpdateRules,
} from '@/features/Empresa/Clientes/actions/price-rules.server';
import { Suspense } from 'react';
import { PriceRunsHistory } from './components/PriceRunsHistory';
import { ReglasPrecioPanel } from './components/ReglasPrecioPanel';
import { PriceRunsHistorySkeleton } from './fallback/PriceRunsHistorySkeleton';

export default async function ReglasPrecioTabContent() {
  const [rules, contracts] = await Promise.all([getPriceUpdateRules(), getContractOptionsForRules()]);

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <ReglasPrecioPanel rules={rules} contracts={contracts} />
      </Card>
      <Card className="p-6">
        <Suspense fallback={<PriceRunsHistorySkeleton />}>
          <PriceRunsHistory />
        </Suspense>
      </Card>
    </div>
  );
}

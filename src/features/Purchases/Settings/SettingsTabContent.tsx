import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StateBlock } from '@/shared/components/common/StateBlock';
import Link from 'next/link';
import { getSupplierCategories } from '../actions/categories.server';
import { getExpenseCategories } from '../actions/expense-categories.server';
import { getWithholdingRegimes } from '../actions/withholding-regimes.server';
import { ExpenseCategoriesSection } from './components/ExpenseCategoriesSection';
import { SupplierCategoriesSection } from './components/SupplierCategoriesSection';
import { WithholdingRegimesSection } from './components/WithholdingRegimesSection';

/**
 * Configuracion de Compras: rubros, conceptos de gasto y regimenes de retencion. Las cuentas y
 * cajas desde las que se paga se administran en Tesoreria.
 */
export default async function SettingsTabContent({ permissions }: { permissions: Record<string, boolean> }) {
  if (permissions['compras:config-compras:view'] !== true)
    return <StateBlock variant="noperm" title="No tenés permiso para ver esta información" />;
  const [categories, expenseCategories, regimes] = await Promise.all([
    getSupplierCategories(),
    getExpenseCategories(),
    getWithholdingRegimes(),
  ]);
  const canUpdate = permissions['compras:config-compras:update'] === true;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <SupplierCategoriesSection categories={categories} canUpdate={canUpdate} />
        <ExpenseCategoriesSection categories={expenseCategories} canUpdate={canUpdate} />
      </div>
      {permissions['tesoreria:config-tesoreria:view'] === true && (
        <Card>
          <CardHeader>
            <CardTitle>Cuentas y cajas</CardTitle>
            <CardDescription>
              Las cuentas bancarias y cajas desde las que se paga se administran en la sección Tesorería.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard/configuration?tab=tesoreria"
              className="text-sm font-medium underline underline-offset-4"
            >
              Ir a Configuración de Tesorería
            </Link>
          </CardContent>
        </Card>
      )}
      <WithholdingRegimesSection regimes={regimes} canUpdate={canUpdate} />
    </div>
  );
}

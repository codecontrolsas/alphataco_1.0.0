import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getPriceUpdateRuns, type PriceUpdateRunRow } from '@/features/Empresa/Clientes/actions/price-rules.server';
import { formatArgentinaDateTime } from '@/shared/lib/argentina-time';
import moment from 'moment';

function adjustmentOf(run: PriceUpdateRunRow): string {
  if (run.coefficients && Object.keys(run.coefficients).length > 0) {
    return Object.entries(run.coefficients)
      .map(([name, value]) => (name === 'indice' ? `Índice ${value}` : `${name} ${value}`))
      .join(' · ');
  }
  return run.factor ? `Factor ${Number(run.factor).toLocaleString('es-AR', { maximumFractionDigits: 6 })}` : '—';
}

/** Historial de ejecuciones de reglas: cuándo, quién, con qué coeficientes y sobre qué contratos. */
export async function PriceRunsHistory() {
  const runs = await getPriceUpdateRuns();

  return (
    <section aria-labelledby="price-runs-title" className="space-y-3">
      <div>
        <h3 id="price-runs-title" className="text-lg font-semibold">
          Historial de ejecuciones
        </h3>
        {runs.length > 0 && (
          <p className="text-muted-foreground text-sm">
            {runs.length === 1 ? '1 corrida' : `Últimas ${runs.length} corridas`}
          </p>
        )}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ejecutada</TableHead>
            <TableHead>Regla</TableHead>
            <TableHead>Vigente desde</TableHead>
            <TableHead>Ajuste</TableHead>
            <TableHead className="text-right">Ítems</TableHead>
            <TableHead>Clientes y contratos</TableHead>
            <TableHead>Ejecutó</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                Todavía no se ejecutó ninguna regla.
              </TableCell>
            </TableRow>
          )}
          {runs.map((run) => (
            <TableRow key={run.id}>
              <TableCell className="whitespace-nowrap tabular-nums">{formatArgentinaDateTime(run.appliedAt)}</TableCell>
              <TableCell className="min-w-48 font-medium whitespace-normal">
                {run.ruleName}
                {run.note && <p className="text-muted-foreground mt-0.5 text-xs font-normal">{run.note}</p>}
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {run.validFrom ? moment(run.validFrom, 'YYYY-MM-DD').format('DD/MM/YYYY') : '—'}
              </TableCell>
              <TableCell className="min-w-28 text-sm whitespace-normal">{adjustmentOf(run)}</TableCell>
              <TableCell className="text-right tabular-nums">{run.itemsAffected}</TableCell>
              <TableCell className="min-w-72 text-sm whitespace-normal">
                {run.contracts.length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <ul className="space-y-0.5">
                    {run.contracts.map((label) => {
                      const [head, number] = label.split(' · N° ');
                      return (
                        <li key={label}>
                          {head}
                          {number && <span className="whitespace-nowrap"> · N° {number}</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </TableCell>
              <TableCell className="text-sm">{run.appliedBy ?? '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

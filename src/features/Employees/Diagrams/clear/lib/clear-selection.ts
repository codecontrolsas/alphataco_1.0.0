import moment from 'moment';
import type { IsoRange } from '../../lib/massive-ranges';

const ISO_DAY = 'YYYY-MM-DD';

/** Parámetros de la URL con los que el calendario abre la limpieza ya con sus fechas. */
export const CLEAR_FROM_PARAM = 'clearFrom';
export const CLEAR_TO_PARAM = 'clearTo';

/** Días sueltos (`YYYY-MM-DD`) → rangos: los días seguidos quedan en un mismo rango. */
export function collapseDaysToRanges(days: readonly string[]): IsoRange[] {
  const ranges: IsoRange[] = [];
  for (const day of [...new Set(days)].sort()) {
    const last = ranges[ranges.length - 1];
    if (last && moment.utc(last.to, ISO_DAY).add(1, 'day').format(ISO_DAY) === day) {
      last.to = day;
    } else {
      ranges.push({ from: day, to: day });
    }
  }
  return ranges;
}

/** Rango que llega por la URL, o `null` si falta alguna fecha o no son válidas. */
export function readRangeFromUrl(params: { get: (name: string) => string | null }): IsoRange | null {
  const from = params.get(CLEAR_FROM_PARAM);
  const to = params.get(CLEAR_TO_PARAM);
  if (!from || !to) return null;
  if (!moment(from, ISO_DAY, true).isValid() || !moment(to, ISO_DAY, true).isValid() || to < from) return null;
  return { from, to };
}

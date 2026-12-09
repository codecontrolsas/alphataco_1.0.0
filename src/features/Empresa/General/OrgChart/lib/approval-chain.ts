/**
 * Cadena de aprobación según el organigrama (punto 6 de la daily del 9/12).
 *
 * Las aprobaciones siguen el camino de sector y jerarquía: lo que pide alguien le llega a su jefe
 * inmediato y, si ese jefe no está o no puede, al jefe del jefe. "Jefe inmediato" son los cargos a los
 * que reporta el cargo del solicitante, junto con los cargos hermanos del mismo puesto y sector (los
 * cinco supervisores de una cuadrilla se ofrecen juntos, no solo el que figura como superior).
 *
 * Lógica pura: no toca la base, la usa el servidor para filtrar el selector de supervisor.
 */

export interface ChainCargo {
  id: string;
  sector_id: string;
  position_id: string;
  reports_to_id: string | null;
  employee_id: string | null;
}

/**
 * Niveles de aprobadores del empleado, del más cercano al más alto. Cada nivel es la lista de
 * empleados titulares de los cargos de ese escalón (sin repetir y sin el propio solicitante).
 * Un empleado sin cargo en el organigrama devuelve una lista vacía.
 */
export function approvalLevels(cargos: readonly ChainCargo[], employeeId: string): string[][] {
  const byId = new Map(cargos.map((cargo) => [cargo.id, cargo]));
  const own = cargos.filter((cargo) => cargo.employee_id === employeeId);
  if (own.length === 0) return [];

  const levels: string[][] = [];
  const seenCargos = new Set(own.map((cargo) => cargo.id));
  const seenEmployees = new Set<string>([employeeId]);
  let frontier = own;

  while (frontier.length > 0) {
    const bosses = new Map<string, ChainCargo>();
    for (const cargo of frontier) {
      const boss = cargo.reports_to_id ? byId.get(cargo.reports_to_id) : undefined;
      if (!boss || seenCargos.has(boss.id)) continue;
      bosses.set(boss.id, boss);
      // Pares del jefe: mismo puesto, mismo sector y mismo superior.
      for (const peer of cargos) {
        if (
          !seenCargos.has(peer.id) &&
          peer.sector_id === boss.sector_id &&
          peer.position_id === boss.position_id &&
          peer.reports_to_id === boss.reports_to_id
        ) {
          bosses.set(peer.id, peer);
        }
      }
    }
    const next = [...bosses.values()];
    next.forEach((cargo) => seenCargos.add(cargo.id));

    const employees: string[] = [];
    for (const cargo of next) {
      if (cargo.employee_id && !seenEmployees.has(cargo.employee_id)) {
        seenEmployees.add(cargo.employee_id);
        employees.push(cargo.employee_id);
      }
    }
    // Un escalón con todos los cargos vacantes no corta la cadena: se sigue subiendo.
    if (employees.length > 0) levels.push(employees);
    frontier = next;
  }

  return levels;
}

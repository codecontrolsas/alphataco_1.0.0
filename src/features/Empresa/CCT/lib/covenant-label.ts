/**
 * Separa el nombre de un convenio en partes para mostrarlo en el árbol (módulo puro).
 *
 * Los convenios se cargan como "0644/12 - Petróleo y Gas - Sindicato del Petróleo ... c/ Cámara ...":
 * número, rama y el detalle de las partes firmantes. El árbol muestra el número y la rama
 * destacados y el detalle en una línea secundaria recortada, con el nombre completo en el `title`.
 * Si el nombre no sigue ese formato, va entero como título.
 */
export interface CovenantLabel {
  code: string | null;
  title: string;
  detail: string | null;
}

const SEPARATOR = ' - ';

export function splitCovenantName(name: string): CovenantLabel {
  const parts = name
    .split(SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return { code: null, title: name, detail: null };

  // El número del convenio tiene dígitos y no tiene espacios (ej. "0644/12", "130/75").
  const hasCode = parts.length > 1 && /\d/.test(parts[0]) && !/\s/.test(parts[0]);
  const rest = hasCode ? parts.slice(1) : parts;
  return {
    code: hasCode ? parts[0] : null,
    title: rest[0] ?? name,
    detail: rest.length > 1 ? rest.slice(1).join(SEPARATOR) : null,
  };
}

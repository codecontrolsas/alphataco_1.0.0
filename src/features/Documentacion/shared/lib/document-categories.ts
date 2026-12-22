/**
 * Bloques del legajo (ticket 968): agrupan los documentos de un empleado o un equipo por el tipo de papel. Fuente única de
 * valores, etiquetas y orden. Módulo puro y sin alias de rutas: también lo usa el seed de la demo.
 */
export const DOCUMENT_CATEGORIES = [
  'identity',
  'insurance',
  'technical',
  'social_security',
  'safety',
  'other',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  identity: 'Identidad y alta',
  insurance: 'Seguros',
  technical: 'Habilitaciones técnicas',
  social_security: 'Previsional e impositivo',
  safety: 'Seguridad, higiene y salud',
  other: 'Otros',
};

export function toDocumentCategory(value: string | null | undefined): DocumentCategory {
  return DOCUMENT_CATEGORIES.find((category) => category === value) ?? 'other';
}

/** Mismas reglas que la migración `document_type_category`: gana la primera que coincide. */
const NAME_RULES: readonly [DocumentCategory, RegExp][] = [
  ['identity', /(alta temprana|\bdni\b|cuil|documento de identidad|contrato de trabajo)/i],
  [
    'social_security',
    /((\bf\.?|formulario) ?931|recibo|sueldo|sindical|n[oó]mina|\barca\b|afip|plan(es)? de pago|aportes|monotributo|ganancias|iibb|ingresos brutos|libre deuda|retenci[oó]n)/i,
  ],
  ['insurance', /(\bart\b|seguro|p[oó]liza|no repetici[oó]n|accidentes personales|responsabilidad civil|\baap\b)/i],
  [
    'safety',
    /(examen|preocupacional|peri[oó]dico m[eé]dico|\bepp\b|elementos de protecci[oó]n|seguridad|higiene|inducci[oó]n|\bapto\b|aptitud|libreta sanitaria|vacuna|\bhse\b|capacitaci[oó]n|trabajo en altura|espacios? confinados?|medio ambiente|permiso de trabajo)/i,
  ],
  [
    'technical',
    /(licencia|habilitaci[oó]n|\bvtv\b|\brto\b|revisi[oó]n t[eé]cnica|curso|carnet|inspecci[oó]n|oblea|certificaci[oó]n|certificado|matr[ií]cula|izaje|operador|manejo defensivo|t[ií]tulo del (veh[ií]culo|automotor)|c[eé]dula|\bruta\b|0 ?km)/i,
  ],
  ['identity', /(cuit|inscripci[oó]n|t[ií]tulo|constancia de alta|estatuto|\bacta\b|pasaporte)/i],
];

/** Bloque sugerido por el nombre del tipo. */
export function suggestDocumentCategory(name: string): DocumentCategory {
  return NAME_RULES.find(([, rule]) => rule.test(name))?.[0] ?? 'other';
}

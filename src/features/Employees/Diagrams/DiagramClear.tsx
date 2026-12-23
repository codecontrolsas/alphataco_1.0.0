'use client';

import { useState } from 'react';
import { ClearForm } from './clear/components/ClearForm';
import { ClearResultPanel, type ClearResult } from './clear/components/ClearResultPanel';

/**
 * Limpieza en lote: se elige a quiénes, qué días y qué novedades; se revisa qué se va a borrar y recién ahí se
 * confirma. El resultado queda en el mismo lugar y «Limpiar más días» vuelve a un formulario vacío (otra `key`).
 */
export function DiagramClear() {
  const [result, setResult] = useState<ClearResult | null>(null);
  const [formKey, setFormKey] = useState(0);

  if (result) {
    return (
      <ClearResultPanel
        result={result}
        onReset={() => {
          setResult(null);
          setFormKey((key) => key + 1);
        }}
      />
    );
  }

  return <ClearForm key={formKey} onCompleted={setResult} />;
}

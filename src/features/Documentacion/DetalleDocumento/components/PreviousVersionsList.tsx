import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, FileText } from 'lucide-react';
import { getPreviousDocumentVersions } from '../actions/previous-versions.server';

/**
 * Historial de archivos de un documento: las versiones anteriores que la renovación o el
 * reemplazo archivaron. La versión vigente es la que se muestra en la pestaña Archivo.
 */
export async function PreviousVersionsList({ documentId, resource }: { documentId: string; resource?: string }) {
  const versions = await getPreviousDocumentVersions(documentId, resource);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Versiones anteriores</CardTitle>
        <CardDescription>
          {versions.length
            ? 'Archivos que se reemplazaron al renovar. El vigente está en Archivo.'
            : 'Todavía no hay: este documento no fue renovado.'}
        </CardDescription>
      </CardHeader>
      {versions.length > 0 && (
        <CardContent>
          <ul className="divide-y rounded-lg border">
            {versions.map((version) => (
              <li key={version.path} className="flex items-center gap-3 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate" title={version.name}>
                    {version.name}
                  </p>
                  {version.replacedOn && (
                    <p className="text-muted-foreground tabular-nums">Reemplazado el {version.replacedOn}</p>
                  )}
                </div>
                <Button asChild variant="outline" size="sm">
                  <a href={version.url} target="_blank" rel="noreferrer" aria-label={`Descargar ${version.name}`}>
                    <Download className="size-4" />
                    Descargar
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}

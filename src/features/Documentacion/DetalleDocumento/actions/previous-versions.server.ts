'use server';

import { DOCUMENT_FILES_EXPIRED_BUCKET, storageDownloadUrls, storageList } from '@/shared/lib/storage';
import { formatArgentinaDay } from '@/shared/lib/argentina-time';
import { prisma } from '@/shared/lib/prisma';
import { getDocumentDetail } from './document-detail.server';

/** Una versión anterior del archivo de un documento, con su enlace de descarga. */
export interface PreviousDocumentVersion {
  path: string;
  url: string;
  /** Nombre original, sin la marca que se le agrega al archivarlo. */
  name: string;
  /** Día argentino en que se reemplazó; `null` si el archivo no lo registra. */
  replacedOn: string | null;
}

/** Marca de `archivedStoragePath`: `.<fecha ISO con guiones>-<8 hex>` antes de la extensión. */
const ARCHIVE_STAMP = /\.(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-[0-9a-f]{8}(?=\.[^.]*$|$)/;

function toVersion(path: string, url: string): PreviousDocumentVersion {
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  const stamp = ARCHIVE_STAMP.exec(fileName);
  if (!stamp) return { path, url, name: fileName, replacedOn: null };
  const [marker, day, hour, minute, second, ms] = stamp;
  return {
    path,
    url,
    name: fileName.replace(marker, ''),
    replacedOn: formatArgentinaDay(`${day}T${hour}:${minute}:${second}.${ms}Z`),
  };
}

/**
 * Versiones anteriores del archivo de un documento: las copias que la renovación/reemplazo dejó en
 * `document-files-expired` (el "historial" del documento).
 *
 * Salen de `previous_paths`, que cada renovación completa: la renovación en lote sube a una carpeta nueva, así que por la
 * carpeta del archivo vigente no se encontrarían. A eso se suman las que se archivaron antes de que existiera esa
 * columna (y las de documentos de empresa, que no la tienen).
 *
 * Estas últimas se listan por la CARPETA del documento actual (la carpeta es por recurso) y se filtran por el
 * nombre del tipo sin su marca final (`(vN)`, fecha o período): `<tipo>-(<marca>)`. Así no se
 * mezclan otros documentos del mismo recurso que viven en la misma carpeta.
 *
 * Perímetro: `getDocumentDetail` ya acota el documento a la empresa activa y valida el tipo privado.
 */
export async function getPreviousDocumentVersions(
  documentId: string,
  resourceParam?: string
): Promise<PreviousDocumentVersion[]> {
  const detail = await getDocumentDetail(documentId, resourceParam);
  const currentPath = detail?.document.document_path;
  if (!detail || !currentPath) return [];
  const stored = await storedPreviousPaths(detail.resource, documentId);
  const inFolder = await previousPathsInFolder(currentPath);
  // Lo más nuevo primero: `previous_paths` se guarda del más viejo al más nuevo.
  const paths = [...new Set([...stored.reverse(), ...inFolder])];
  if (!paths.length) return [];

  const urls = await storageDownloadUrls(DOCUMENT_FILES_EXPIRED_BUCKET, paths);
  if (!urls.ok) return [];
  return urls.data.map(({ path, url }) => toVersion(path, url));
}

async function storedPreviousPaths(resource: 'employee' | 'vehicle' | 'company', id: string): Promise<string[]> {
  if (resource === 'company') return [];
  const query = { where: { id }, select: { previous_paths: true } } as const;
  const row =
    resource === 'employee'
      ? await prisma.documents_employees.findUnique(query)
      : await prisma.documents_equipment.findUnique(query);
  return [...(row?.previous_paths ?? [])];
}

async function previousPathsInFolder(currentPath: string): Promise<string[]> {
  const slash = currentPath.lastIndexOf('/');
  if (slash < 0) return [];
  const folder = currentPath.slice(0, slash);
  const fileName = currentPath.slice(slash + 1);
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  // Las versiones archivadas conservan el nombre base (con su marca) y suman un sufijo único.
  const stem = base.replace(/\([^)]*\)\s*$/, '');
  const prefix = stem ? `${stem}(` : base;

  const listed = await storageList(DOCUMENT_FILES_EXPIRED_BUCKET, folder);
  if (!listed.ok) return [];
  return listed.data
    .map((entry) => `${folder}/${entry.name}`)
    .filter((path) => path.slice(folder.length + 1).startsWith(prefix))
    .sort()
    .reverse();
}

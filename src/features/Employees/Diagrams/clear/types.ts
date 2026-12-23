import type { getDiagramClearCatalog, getDiagramClearPreview } from './actions.server';

export type DiagramClearCatalog = Awaited<ReturnType<typeof getDiagramClearCatalog>>;
export type DiagramClearPreview = Extract<Awaited<ReturnType<typeof getDiagramClearPreview>>, { ok: true }>;
export type ClearPreviewEmployee = DiagramClearPreview['employees'][number];
export type ClearPreviewType = DiagramClearPreview['types'][number];

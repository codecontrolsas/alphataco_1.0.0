import { Skeleton } from '@/components/ui/skeleton';

export function DocumentDossierSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="bg-card flex items-center gap-5 rounded-xl border p-5">
        <Skeleton className="size-24 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-56 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      {[0, 1, 2].map((block) => (
        <Skeleton key={block} className="h-40 w-full rounded-xl" />
      ))}
    </div>
  );
}

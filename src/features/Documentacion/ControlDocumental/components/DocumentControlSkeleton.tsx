import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function DocumentControlSkeleton() {
  return (
    <Card aria-hidden="true">
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-6 w-11 rounded-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </CardContent>
    </Card>
  );
}

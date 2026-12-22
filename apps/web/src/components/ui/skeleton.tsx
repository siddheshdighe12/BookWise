import * as React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'shimmer-sweep rounded-2xl',
        className
      )}
      {...props}
    />
  );
}

export function ProviderCardSkeleton() {
  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-white/10 p-5 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
      <div className="flex items-center gap-3">
        <Skeleton className="w-14 h-14 rounded-2xl" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-3/4 rounded-lg" />
          <Skeleton className="h-3 w-1/2 rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-4 w-1/4 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
}

export function CategoryCardSkeleton() {
  return (
    <div className="relative h-64 rounded-3xl overflow-hidden shimmer-sweep border border-slate-200/80 dark:border-white/10 p-6 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <Skeleton className="w-10 h-10 rounded-2xl" />
        <Skeleton className="w-24 h-6 rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-6 w-2/3 rounded-lg" />
        <Skeleton className="h-3 w-4/5 rounded-lg" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

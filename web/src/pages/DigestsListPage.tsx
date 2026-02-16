import { PageHeader } from "@/components/layout/PageHeader";
import { DigestCard } from "@/components/digests/DigestCard";
import { useDigests, useRetryDigest } from "@/lib/hooks/use-digests";

export function DigestsListPage() {
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useDigests();
  const retryDigest = useRetryDigest();

  const digests = data?.pages.flatMap((page) => page.digests) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Digests" description="Your past content digests" />

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="border-border animate-pulse rounded-lg border p-4"
            >
              <div className="bg-muted h-5 w-40 rounded" />
              <div className="bg-muted mt-2 h-4 w-32 rounded" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && digests.length === 0 && (
        <div className="border-border rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">
            No digests yet. Once your topics run on schedule, digests will appear
            here.
          </p>
        </div>
      )}

      {digests.length > 0 && (
        <div className="space-y-3">
          {digests.map((digest) => (
            <DigestCard
              key={digest.id}
              digest={digest}
              onRetry={
                digest.status === "failed"
                  ? () => retryDigest.mutate(digest.id)
                  : undefined
              }
              retrying={retryDigest.isPending}
            />
          ))}
        </div>
      )}

      {hasNextPage && (
        <div className="text-center">
          <button
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="border-border rounded-md border px-6 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
          >
            {isFetchingNextPage ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </div>
  );
}

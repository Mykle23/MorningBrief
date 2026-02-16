import { useParams, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { DigestStatusBadge } from "@/components/digests/DigestStatusBadge";
import { DigestItemCard } from "@/components/digests/DigestItemCard";
import { useDigest, useRetryDigest } from "@/lib/hooks/use-digests";
import { formatDuration } from "@/lib/utils";

export function DigestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: digest, isLoading } = useDigest(id!);
  const retryDigest = useRetryDigest();

  if (isLoading || !digest) {
    return (
      <div className="space-y-4">
        <div className="bg-muted h-8 w-48 animate-pulse rounded" />
        <div className="bg-muted h-40 animate-pulse rounded-lg" />
        <div className="bg-muted h-40 animate-pulse rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate("/digests")}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Digests
      </button>

      <PageHeader
        title={`${digest.topicName} — ${format(new Date(digest.periodEnd), "MMM d, yyyy")}`}
        description={`${digest.itemCount} item${digest.itemCount !== 1 ? "s" : ""} · ${formatDuration(digest.totalTimeSaved)} saved`}
        action={<DigestStatusBadge status={digest.status} />}
      />

      {digest.status === "failed" && (
        <div className="rounded-lg bg-red-50 p-4">
          <p className="text-sm text-red-800">
            {digest.errorMessage ?? "Digest failed to generate."}
          </p>
          <button
            onClick={() => retryDigest.mutate(digest.id)}
            disabled={retryDigest.isPending}
            className="mt-2 text-sm font-medium text-red-600 hover:text-red-800"
          >
            {retryDigest.isPending ? "Retrying..." : "Retry"}
          </button>
        </div>
      )}

      {digest.items.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No items in this digest.
        </p>
      )}

      <div className="space-y-4">
        {digest.items.map((item) => (
          <DigestItemCard key={item.contentItemId} item={item} />
        ))}
      </div>
    </div>
  );
}

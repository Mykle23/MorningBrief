import { Link } from "react-router";
import { format } from "date-fns";
import { DigestStatusBadge } from "./DigestStatusBadge";
import { formatDuration } from "@/lib/utils";
import type { Digest } from "@/lib/api/digests";

interface DigestCardProps {
  digest: Digest;
  onRetry?: () => void;
  retrying?: boolean;
}

export function DigestCard({ digest, onRetry, retrying }: DigestCardProps) {
  return (
    <Link
      to={`/digests/${digest.id}`}
      className="border-border hover:bg-accent/50 block rounded-lg border p-4 transition-colors"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{digest.topicName}</h3>
            <DigestStatusBadge status={digest.status} />
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            {format(new Date(digest.periodEnd), "MMM d, yyyy")}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="text-muted-foreground">
            {digest.itemCount} item{digest.itemCount !== 1 ? "s" : ""}
          </p>
          {digest.totalTimeSaved > 0 && (
            <p className="text-muted-foreground">
              {formatDuration(digest.totalTimeSaved)} saved
            </p>
          )}
        </div>
      </div>
      {digest.status === "failed" && onRetry && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRetry();
          }}
          disabled={retrying}
          className="mt-2 text-xs font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
        >
          {retrying ? "Retrying..." : "Retry"}
        </button>
      )}
    </Link>
  );
}

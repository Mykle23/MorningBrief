import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { SourceCard } from "@/components/sources/SourceCard";
import { AddSourceDialog } from "@/components/sources/AddSourceDialog";
import { useSources, useUnsubscribeFromSource } from "@/lib/hooks/use-sources";

export function SourcesPage() {
  const { data: sources, isLoading } = useSources();
  const unsubscribe = useUnsubscribeFromSource();
  const [showAdd, setShowAdd] = useState(false);
  const [unsubscribingId, setUnsubscribingId] = useState<string | null>(null);

  const handleUnsubscribe = (sourceId: string) => {
    setUnsubscribingId(sourceId);
    unsubscribe.mutate(sourceId, {
      onSettled: () => setUnsubscribingId(null),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sources"
        description="Your subscribed content sources"
        action={
          <button
            onClick={() => setShowAdd(true)}
            className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90"
          >
            + Add Source
          </button>
        }
      />

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="border-border animate-pulse rounded-lg border p-4"
            >
              <div className="bg-muted h-5 w-40 rounded" />
              <div className="bg-muted mt-2 h-3 w-60 rounded" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && sources && sources.length === 0 && (
        <div className="border-border rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">
            No sources yet. Subscribe to YouTube channels to start.
          </p>
          <button
            onClick={() => setShowAdd(true)}
            className="bg-primary text-primary-foreground mt-4 rounded-md px-4 py-2 text-sm font-medium"
          >
            Add your first source
          </button>
        </div>
      )}

      {sources && sources.length > 0 && (
        <div className="space-y-3">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              onUnsubscribe={handleUnsubscribe}
              unsubscribing={unsubscribingId === source.id}
            />
          ))}
        </div>
      )}

      {showAdd && (
        <AddSourceDialog
          onClose={() => setShowAdd(false)}
          onSourceAdded={() => setShowAdd(false)}
        />
      )}
    </div>
  );
}

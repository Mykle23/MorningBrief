import { Youtube, Trash2 } from "lucide-react";
import type { Source } from "@/lib/api/sources";

interface SourceCardProps {
  source: Source;
  usedInTopics?: string[];
  onUnsubscribe: (sourceId: string) => void;
  unsubscribing?: boolean;
}

function PluginIcon({ pluginName }: { pluginName: string }) {
  if (pluginName === "youtube")
    return <Youtube className="h-5 w-5 text-red-500" />;
  return (
    <span className="text-muted-foreground text-xs font-medium uppercase">
      {pluginName}
    </span>
  );
}

export function SourceCard({
  source,
  usedInTopics,
  onUnsubscribe,
  unsubscribing,
}: SourceCardProps) {
  return (
    <div className="border-border flex items-center justify-between rounded-lg border p-4">
      <div className="flex items-center gap-3">
        {source.thumbnail ? (
          <img
            src={source.thumbnail}
            alt={source.displayName}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <PluginIcon pluginName={source.pluginName} />
        )}
        <div>
          <h3 className="text-sm font-medium">{source.displayName}</h3>
          {usedInTopics && usedInTopics.length > 0 && (
            <p className="text-muted-foreground mt-0.5 text-xs">
              Used in: {usedInTopics.join(", ")}
            </p>
          )}
          {usedInTopics && usedInTopics.length === 0 && (
            <p className="mt-0.5 text-xs text-amber-600">Not assigned to any topic</p>
          )}
        </div>
      </div>
      <button
        onClick={() => onUnsubscribe(source.id)}
        disabled={unsubscribing}
        className="text-muted-foreground hover:text-destructive rounded p-2 transition-colors disabled:opacity-50"
        title="Unsubscribe"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

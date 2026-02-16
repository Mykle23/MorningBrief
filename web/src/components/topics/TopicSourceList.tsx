import { X, Youtube } from "lucide-react";
import type { Source } from "@/lib/api/sources";

interface TopicSourceListProps {
  sources: Source[];
  onRemove: (sourceId: string) => void;
  removing?: string | null;
}

function PluginIcon({ pluginName }: { pluginName: string }) {
  if (pluginName === "youtube") return <Youtube className="h-4 w-4 text-red-500" />;
  return <span className="text-muted-foreground text-xs uppercase">{pluginName}</span>;
}

export function TopicSourceList({ sources, onRemove, removing }: TopicSourceListProps) {
  if (sources.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No sources assigned. Add a source to start receiving content.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {sources.map((source) => (
        <div
          key={source.id}
          className="border-border flex items-center justify-between rounded-md border px-3 py-2"
        >
          <div className="flex items-center gap-2">
            <PluginIcon pluginName={source.pluginName} />
            <span className="text-sm font-medium">{source.displayName}</span>
          </div>
          <button
            onClick={() => onRemove(source.id)}
            disabled={removing === source.id}
            className="text-muted-foreground hover:text-destructive rounded p-1 transition-colors disabled:opacity-50"
            title="Remove from topic"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

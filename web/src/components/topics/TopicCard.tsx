import { Link } from "react-router";
import { formatDistanceToNow } from "date-fns";
import cronstrue from "cronstrue";
import type { Topic } from "@/lib/api/topics";
import { cn } from "@/lib/utils";

interface TopicCardProps {
  topic: Topic;
  sourceCount?: number;
  onToggleActive?: (isActive: boolean) => void;
}

function getCronLabel(cron: string): string {
  try {
    return cronstrue.toString(cron);
  } catch {
    return cron;
  }
}

export function TopicCard({ topic, sourceCount, onToggleActive }: TopicCardProps) {
  return (
    <Link
      to={`/topics/${topic.id}`}
      className="border-border hover:bg-accent/50 block rounded-lg border p-4 transition-colors"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium">{topic.name}</h3>
          <p className="text-muted-foreground mt-1 text-sm">
            {getCronLabel(topic.schedule)}
          </p>
          <div className="text-muted-foreground mt-2 flex items-center gap-3 text-xs">
            {sourceCount !== undefined && (
              <span>{sourceCount} source{sourceCount !== 1 ? "s" : ""}</span>
            )}
            {topic.lastDigestAt && (
              <span>
                Last digest{" "}
                {formatDistanceToNow(new Date(topic.lastDigestAt), {
                  addSuffix: true,
                })}
              </span>
            )}
            {!topic.lastDigestAt && <span>Never run</span>}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleActive?.(!topic.isActive);
          }}
          className={cn(
            "relative ml-3 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
            topic.isActive ? "bg-primary" : "bg-muted",
          )}
          role="switch"
          aria-checked={topic.isActive}
        >
          <span
            className={cn(
              "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
              topic.isActive ? "translate-x-5" : "translate-x-0",
            )}
          />
        </button>
      </div>
    </Link>
  );
}

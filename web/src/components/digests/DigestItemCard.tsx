import { ExternalLink, Clock } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import type { DigestItem } from "@/lib/api/digests";

interface DigestItemCardProps {
  item: DigestItem;
}

export function DigestItemCard({ item }: DigestItemCardProps) {
  return (
    <div className="border-border rounded-lg border p-4">
      <div className="flex gap-4">
        {item.thumbnail && (
          <img
            src={item.thumbnail}
            alt=""
            className="hidden h-20 w-36 shrink-0 rounded object-cover sm:block"
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium leading-snug">{item.title}</h3>
          <div className="text-muted-foreground mt-1 flex items-center gap-2 text-xs">
            <span>{item.author}</span>
            {item.duration && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDuration(item.duration)}
                </span>
              </>
            )}
          </div>
          {item.summary && (
            <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-relaxed">
              {item.summary}
            </p>
          )}
          {!item.summary && (
            <p className="mt-2 text-xs italic text-amber-600">
              No summary available
            </p>
          )}
          <div className="mt-3 flex items-center justify-between">
            {item.timeSavedSeconds > 0 && (
              <span className="text-xs text-green-600">
                Saved {formatDuration(item.timeSavedSeconds)}
              </span>
            )}
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-muted-foreground hover:text-foreground ml-auto flex items-center gap-1 text-xs transition-colors"
            >
              Open <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

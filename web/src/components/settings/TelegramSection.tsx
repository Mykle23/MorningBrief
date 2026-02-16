import { ExternalLink, Unlink, CheckCircle, AlertTriangle } from "lucide-react";
import {
  useDeliveryStatus,
  useGetTelegramLink,
  useUnlinkTelegram,
} from "@/lib/hooks/use-delivery";

export function TelegramSection() {
  const { data: status, isLoading } = useDeliveryStatus();
  const getTelegramLink = useGetTelegramLink();
  const unlinkTelegram = useUnlinkTelegram();

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="bg-muted h-5 w-40 animate-pulse rounded" />
        <div className="bg-muted h-10 w-48 animate-pulse rounded" />
      </div>
    );
  }

  const isLinked = status?.telegram.linked ?? false;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {isLinked ? (
          <>
            <CheckCircle className="h-5 w-5 text-green-600" />
            <span className="text-sm font-medium text-green-800">
              Telegram linked
            </span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <span className="text-sm font-medium text-amber-800">
              Telegram not linked
            </span>
          </>
        )}
      </div>

      {isLinked && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-sm">
            Your Telegram is connected. Digests will be delivered to your chat.
          </p>
          <button
            onClick={() => unlinkTelegram.mutate()}
            disabled={unlinkTelegram.isPending}
            className="text-destructive hover:text-destructive/80 flex items-center gap-1.5 text-sm font-medium transition-colors"
          >
            <Unlink className="h-4 w-4" />
            {unlinkTelegram.isPending ? "Unlinking..." : "Unlink Telegram"}
          </button>
        </div>
      )}

      {!isLinked && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-sm">
            Link your Telegram account to receive digests directly in your chat.
          </p>

          {getTelegramLink.data && (
            <a
              href={getTelegramLink.data.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#0088cc] inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Open in Telegram
              <ExternalLink className="h-4 w-4" />
            </a>
          )}

          {!getTelegramLink.data && (
            <button
              onClick={() => getTelegramLink.mutate()}
              disabled={getTelegramLink.isPending}
              className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {getTelegramLink.isPending
                ? "Getting link..."
                : "Get Telegram Link"}
            </button>
          )}

          {getTelegramLink.isError && (
            <p className="text-sm text-destructive">
              {getTelegramLink.error.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

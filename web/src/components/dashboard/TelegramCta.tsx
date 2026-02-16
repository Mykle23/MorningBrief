import { Link } from "react-router";
import { AlertTriangle, CheckCircle } from "lucide-react";
import { useDeliveryStatus } from "@/lib/hooks/use-delivery";

export function TelegramCta() {
  const { data: status, isLoading } = useDeliveryStatus();

  if (isLoading) return null;

  const isLinked = status?.telegram.linked ?? false;

  if (isLinked) {
    return (
      <div className="border-border flex items-center gap-2 rounded-lg border p-3">
        <CheckCircle className="h-4 w-4 shrink-0 text-green-600" />
        <span className="text-sm text-green-800">Telegram linked</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
        <span className="text-sm font-medium text-amber-800">
          Telegram not linked
        </span>
      </div>
      <Link
        to="/settings"
        className="mt-2 inline-block text-sm font-medium text-amber-700 underline"
      >
        Link now
      </Link>
    </div>
  );
}

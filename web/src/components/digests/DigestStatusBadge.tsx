import { cn } from "@/lib/utils";

interface DigestStatusBadgeProps {
  status: "pending" | "summarizing" | "delivered" | "failed";
}

const statusConfig = {
  pending: { label: "Pending", className: "bg-amber-100 text-amber-800" },
  summarizing: { label: "Summarizing", className: "bg-blue-100 text-blue-800" },
  delivered: { label: "Delivered", className: "bg-green-100 text-green-800" },
  failed: { label: "Failed", className: "bg-red-100 text-red-800" },
};

export function DigestStatusBadge({ status }: DigestStatusBadgeProps) {
  const config = statusConfig[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        config.className,
      )}
    >
      {config.label}
    </span>
  );
}

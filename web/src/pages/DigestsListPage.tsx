import { PageHeader } from "@/components/layout/PageHeader";

export function DigestsListPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Digests" />
      <p className="text-muted-foreground text-sm">
        Your past digests will appear here.
      </p>
    </div>
  );
}

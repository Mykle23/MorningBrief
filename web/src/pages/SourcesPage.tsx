import { PageHeader } from "@/components/layout/PageHeader";

export function SourcesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Sources" />
      <p className="text-muted-foreground text-sm">
        Your subscribed sources will appear here.
      </p>
    </div>
  );
}

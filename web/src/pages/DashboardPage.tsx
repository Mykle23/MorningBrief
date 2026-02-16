import { PageHeader } from "@/components/layout/PageHeader";

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of your content digests"
      />
      <p className="text-muted-foreground text-sm">
        Dashboard coming soon. Start by creating a topic.
      </p>
    </div>
  );
}

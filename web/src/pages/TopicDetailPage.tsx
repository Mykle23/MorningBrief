import { PageHeader } from "@/components/layout/PageHeader";
import { useParams } from "react-router";

export function TopicDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <PageHeader title="Topic Detail" description={`ID: ${id}`} />
      <p className="text-muted-foreground text-sm">
        Topic detail view coming soon.
      </p>
    </div>
  );
}

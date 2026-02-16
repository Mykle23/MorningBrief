import { PageHeader } from "@/components/layout/PageHeader";
import { useParams } from "react-router";

export function DigestDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <PageHeader title="Digest Detail" description={`ID: ${id}`} />
      <p className="text-muted-foreground text-sm">
        Digest detail view coming soon.
      </p>
    </div>
  );
}

import { PageHeader } from "@/components/layout/PageHeader";
import { Link } from "react-router";

export function TopicsListPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Topics"
        action={
          <Link
            to="/topics/new"
            className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90"
          >
            + New Topic
          </Link>
        }
      />
      <p className="text-muted-foreground text-sm">
        No topics yet. Create your first topic to get started.
      </p>
    </div>
  );
}

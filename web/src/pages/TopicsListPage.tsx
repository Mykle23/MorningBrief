import { Link } from "react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { TopicCard } from "@/components/topics/TopicCard";
import { useTopics, useUpdateTopic } from "@/lib/hooks/use-topics";

export function TopicsListPage() {
  const { data: topics, isLoading } = useTopics();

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

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="border-border animate-pulse rounded-lg border p-4"
            >
              <div className="bg-muted h-5 w-40 rounded" />
              <div className="bg-muted mt-2 h-4 w-60 rounded" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && topics && topics.length === 0 && (
        <div className="border-border rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground text-sm">
            No topics yet. Create your first topic to start receiving digests.
          </p>
          <Link
            to="/topics/new"
            className="bg-primary text-primary-foreground mt-4 inline-block rounded-md px-4 py-2 text-sm font-medium"
          >
            Create your first topic
          </Link>
        </div>
      )}

      {topics && topics.length > 0 && (
        <div className="space-y-3">
          {topics.map((topic) => (
            <TopicCardWithToggle key={topic.id} topic={topic} />
          ))}
        </div>
      )}
    </div>
  );
}

function TopicCardWithToggle({ topic }: { topic: ReturnType<typeof useTopics>["data"] extends (infer T)[] | undefined ? T : never }) {
  const updateTopic = useUpdateTopic(topic.id);

  return (
    <TopicCard
      topic={topic}
      onToggleActive={(isActive) =>
        updateTopic.mutate({ isActive })
      }
    />
  );
}

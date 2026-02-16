import { Link } from "react-router";
import { format } from "date-fns";
import cronstrue from "cronstrue";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { TelegramCta } from "@/components/dashboard/TelegramCta";
import { DigestStatusBadge } from "@/components/digests/DigestStatusBadge";
import { useTopics } from "@/lib/hooks/use-topics";
import { useSources } from "@/lib/hooks/use-sources";
import { useDigests } from "@/lib/hooks/use-digests";

function getCronLabel(cron: string): string {
  try {
    return cronstrue.toString(cron);
  } catch {
    return cron;
  }
}

export function DashboardPage() {
  const { data: topics, isLoading: topicsLoading } = useTopics();
  const { data: sources, isLoading: sourcesLoading } = useSources();
  const { data: digestsData, isLoading: digestsLoading } = useDigests();

  const digests = digestsData?.pages.flatMap((p) => p.digests) ?? [];
  const recentDigests = digests.slice(0, 5);
  const isLoading = topicsLoading || sourcesLoading || digestsLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of your content digests"
      />

      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="border-border h-20 animate-pulse rounded-lg border"
              />
            ))}
          </div>
        </div>
      )}

      {!isLoading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatsCards
              topicCount={topics?.length ?? 0}
              sourceCount={sources?.length ?? 0}
              digestCount={digests.length}
            />
            <TelegramCta />
          </div>

          {/* Topics preview */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Your Topics</h2>
              <Link
                to="/topics"
                className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              >
                View all
              </Link>
            </div>
            {topics && topics.length === 0 && (
              <div className="border-border rounded-lg border border-dashed p-6 text-center">
                <p className="text-muted-foreground text-sm">
                  No topics yet.
                </p>
                <Link
                  to="/topics/new"
                  className="bg-primary text-primary-foreground mt-3 inline-block rounded-md px-4 py-2 text-sm font-medium"
                >
                  Create your first topic
                </Link>
              </div>
            )}
            {topics && topics.length > 0 && (
              <div className="border-border divide-border divide-y rounded-lg border">
                {topics.slice(0, 5).map((topic) => (
                  <Link
                    key={topic.id}
                    to={`/topics/${topic.id}`}
                    className="hover:bg-accent/50 flex items-center justify-between px-4 py-3 transition-colors first:rounded-t-lg last:rounded-b-lg"
                  >
                    <div>
                      <span className="text-sm font-medium">{topic.name}</span>
                      <span className="text-muted-foreground ml-2 text-xs">
                        {getCronLabel(topic.schedule)}
                      </span>
                    </div>
                    <span
                      className={`h-2 w-2 rounded-full ${topic.isActive ? "bg-green-500" : "bg-muted"}`}
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent digests */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Recent Digests</h2>
              {recentDigests.length > 0 && (
                <Link
                  to="/digests"
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  View all
                </Link>
              )}
            </div>
            {recentDigests.length === 0 && (
              <p className="text-muted-foreground text-sm">
                No digests yet. They will appear here once your topics run.
              </p>
            )}
            {recentDigests.length > 0 && (
              <div className="border-border divide-border divide-y rounded-lg border">
                {recentDigests.map((digest) => (
                  <Link
                    key={digest.id}
                    to={`/digests/${digest.id}`}
                    className="hover:bg-accent/50 flex items-center justify-between px-4 py-3 transition-colors first:rounded-t-lg last:rounded-b-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground text-xs">
                        {format(new Date(digest.periodEnd), "MMM d")}
                      </span>
                      <span className="text-sm">{digest.topicName}</span>
                      <span className="text-muted-foreground text-xs">
                        {digest.itemCount} item{digest.itemCount !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <DigestStatusBadge status={digest.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

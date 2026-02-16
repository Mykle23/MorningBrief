import { useState } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { TopicForm, type TopicFormData } from "@/components/topics/TopicForm";
import { TopicSourceList } from "@/components/topics/TopicSourceList";
import { AddSourceDialog } from "@/components/sources/AddSourceDialog";
import { useTopic, useUpdateTopic, useDeleteTopic } from "@/lib/hooks/use-topics";
import {
  useTopicSources,
  useRemoveSourceFromTopic,
  useAssignSourceToTopic,
} from "@/lib/hooks/use-sources";
import { useTriggerDigest } from "@/lib/hooks/use-digests";

export function TopicDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: topic, isLoading } = useTopic(id!);
  const updateTopic = useUpdateTopic(id!);
  const deleteTopic = useDeleteTopic();
  const { data: sources } = useTopicSources(id!);
  const removeSource = useRemoveSourceFromTopic(id!);
  const assignSource = useAssignSourceToTopic(id!);
  const triggerDigest = useTriggerDigest();
  const [showAddSource, setShowAddSource] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [removingSourceId, setRemovingSourceId] = useState<string | null>(null);

  if (isLoading || !topic) {
    return (
      <div className="space-y-4">
        <div className="bg-muted h-8 w-48 animate-pulse rounded" />
        <div className="bg-muted h-64 animate-pulse rounded-lg" />
      </div>
    );
  }

  const handleUpdate = (data: TopicFormData) => {
    updateTopic.mutate({
      name: data.name,
      schedule: data.schedule,
      timezone: data.timezone,
      aiInstructions: data.aiInstructions || null,
    });
  };

  const handleDelete = () => {
    deleteTopic.mutate(topic.id, {
      onSuccess: () => navigate("/topics"),
    });
  };

  const handleRemoveSource = (sourceId: string) => {
    setRemovingSourceId(sourceId);
    removeSource.mutate(sourceId, {
      onSettled: () => setRemovingSourceId(null),
    });
  };

  const handleSourceAdded = (sourceId: string) => {
    assignSource.mutate(sourceId);
    setShowAddSource(false);
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <button
        onClick={() => navigate("/topics")}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Topics
      </button>

      <PageHeader
        title={topic.name}
        action={
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="text-muted-foreground hover:text-destructive rounded-md p-2 transition-colors"
            title="Delete topic"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        }
      />

      {showDeleteConfirm && (
        <div className="border-destructive/20 bg-destructive/5 rounded-lg border p-4">
          <p className="text-sm">
            Delete <strong>{topic.name}</strong>? This will also remove the
            schedule and all digest history for this topic.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={handleDelete}
              disabled={deleteTopic.isPending}
              className="bg-destructive text-destructive-foreground rounded-md px-3 py-1.5 text-sm font-medium"
            >
              {deleteTopic.isPending ? "Deleting..." : "Delete"}
            </button>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="border-border rounded-md border px-3 py-1.5 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="border-border rounded-lg border p-4">
        <h2 className="mb-4 font-medium">Settings</h2>
        <TopicForm
          initialData={{
            name: topic.name,
            schedule: topic.schedule,
            timezone: topic.timezone,
            aiInstructions: topic.aiInstructions ?? "",
          }}
          onSubmit={handleUpdate}
          loading={updateTopic.isPending}
          submitLabel="Save Changes"
        />
        {updateTopic.isSuccess && (
          <p className="mt-2 text-sm text-green-600">Saved!</p>
        )}
      </div>

      <div className="border-border rounded-lg border p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-medium">
            Sources {sources ? `(${sources.length})` : ""}
          </h2>
          <button
            onClick={() => setShowAddSource(true)}
            className="bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-primary/90"
          >
            + Add Source
          </button>
        </div>
        <TopicSourceList
          sources={sources ?? []}
          onRemove={handleRemoveSource}
          removing={removingSourceId}
        />
      </div>

      <button
        onClick={() => triggerDigest.mutate(topic.id)}
        disabled={triggerDigest.isPending}
        className="border-border w-full rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
      >
        {triggerDigest.isPending ? "Triggering..." : "Trigger Digest Now"}
      </button>
      {triggerDigest.isSuccess && (
        <p className="text-muted-foreground text-center text-sm">
          Digest triggered! Check your delivery channel.
        </p>
      )}

      {showAddSource && (
        <AddSourceDialog
          onClose={() => setShowAddSource(false)}
          onSourceAdded={handleSourceAdded}
        />
      )}
    </div>
  );
}

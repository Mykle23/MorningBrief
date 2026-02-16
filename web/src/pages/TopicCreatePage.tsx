import { useNavigate } from "react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { TopicForm, type TopicFormData } from "@/components/topics/TopicForm";
import { useCreateTopic } from "@/lib/hooks/use-topics";

export function TopicCreatePage() {
  const navigate = useNavigate();
  const createTopic = useCreateTopic();

  const handleSubmit = (data: TopicFormData) => {
    createTopic.mutate(
      {
        name: data.name,
        schedule: data.schedule,
        timezone: data.timezone,
        aiInstructions: data.aiInstructions || undefined,
      },
      {
        onSuccess: (topic) => {
          navigate(`/topics/${topic.id}`);
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader title="Create Topic" />
      <TopicForm
        onSubmit={handleSubmit}
        loading={createTopic.isPending}
        submitLabel="Create Topic"
      />
      {createTopic.isError && (
        <p className="text-sm text-destructive">
          {createTopic.error.message}
        </p>
      )}
    </div>
  );
}

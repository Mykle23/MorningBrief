import { useState } from "react";
import { SchedulePicker } from "./SchedulePicker";

export interface TopicFormData {
  name: string;
  schedule: string;
  timezone: string;
  aiInstructions: string;
}

interface TopicFormProps {
  initialData?: TopicFormData;
  onSubmit: (data: TopicFormData) => void;
  loading?: boolean;
  submitLabel?: string;
}

const defaultTimezone =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Madrid";

const defaultData: TopicFormData = {
  name: "",
  schedule: "0 7 * * *",
  timezone: defaultTimezone,
  aiInstructions: "",
};

export function TopicForm({
  initialData,
  onSubmit,
  loading,
  submitLabel = "Save",
}: TopicFormProps) {
  const [data, setData] = useState<TopicFormData>({
    ...defaultData,
    ...initialData,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof TopicFormData, string>>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: typeof errors = {};
    if (!data.name.trim()) newErrors.name = "Name is required";
    if (!data.schedule.trim()) newErrors.schedule = "Schedule is required";
    if (!data.timezone.trim()) newErrors.timezone = "Timezone is required";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-medium">
          Name
        </label>
        <input
          id="name"
          type="text"
          value={data.name}
          onChange={(e) => setData({ ...data, name: e.target.value })}
          placeholder="e.g. Programming, AI News"
          className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        {errors.name && (
          <p className="mt-1 text-xs text-destructive">{errors.name}</p>
        )}
      </div>

      <SchedulePicker
        value={data.schedule}
        onChange={(schedule) => setData({ ...data, schedule })}
      />
      {errors.schedule && (
        <p className="text-xs text-destructive">{errors.schedule}</p>
      )}

      <div>
        <label htmlFor="timezone" className="mb-1 block text-sm font-medium">
          Timezone
        </label>
        <input
          id="timezone"
          type="text"
          value={data.timezone}
          onChange={(e) => setData({ ...data, timezone: e.target.value })}
          className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        {errors.timezone && (
          <p className="mt-1 text-xs text-destructive">{errors.timezone}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="aiInstructions"
          className="mb-1 block text-sm font-medium"
        >
          AI Instructions{" "}
          <span className="text-muted-foreground font-normal">(optional)</span>
        </label>
        <textarea
          id="aiInstructions"
          rows={3}
          value={data.aiInstructions}
          onChange={(e) => setData({ ...data, aiInstructions: e.target.value })}
          placeholder="e.g. Focus on practical code examples and breaking changes"
          className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {loading ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

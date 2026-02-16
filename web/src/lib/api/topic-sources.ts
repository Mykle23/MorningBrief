import { apiFetch } from "./client";
import type { Source } from "./sources";

export async function getTopicSources(topicId: string): Promise<Source[]> {
  return apiFetch<Source[]>(`/topics/${topicId}/sources`);
}

export async function assignSourceToTopic(
  topicId: string,
  sourceId: string,
): Promise<void> {
  await apiFetch(`/topics/${topicId}/sources`, {
    method: "POST",
    body: JSON.stringify({ sourceId }),
  });
}

export async function removeSourceFromTopic(
  topicId: string,
  sourceId: string,
): Promise<void> {
  await apiFetch(`/topics/${topicId}/sources/${sourceId}`, {
    method: "DELETE",
  });
}

import { apiFetch } from "./client";

export interface Topic {
  id: string;
  name: string;
  schedule: string;
  timezone: string;
  aiInstructions: string | null;
  isActive: boolean;
  lastDigestAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTopicInput {
  name: string;
  schedule: string;
  timezone: string;
  aiInstructions?: string;
}

export interface UpdateTopicInput {
  name?: string;
  schedule?: string;
  timezone?: string;
  aiInstructions?: string | null;
  isActive?: boolean;
}

export async function getTopics(): Promise<Topic[]> {
  return apiFetch<Topic[]>("/topics");
}

export async function getTopic(id: string): Promise<Topic> {
  return apiFetch<Topic>(`/topics/${id}`);
}

export async function createTopic(data: CreateTopicInput): Promise<Topic> {
  return apiFetch<Topic>("/topics", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateTopic(
  id: string,
  data: UpdateTopicInput,
): Promise<Topic> {
  return apiFetch<Topic>(`/topics/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteTopic(id: string): Promise<void> {
  await apiFetch(`/topics/${id}`, { method: "DELETE" });
}

import { apiFetch } from "./client";

export interface DigestItem {
  contentItemId: string;
  title: string;
  url: string;
  author: string;
  publishedAt: string;
  contentType: string;
  thumbnail: string | null;
  duration: number | null;
  summary: string | null;
  timeSavedSeconds: number;
}

export interface Digest {
  id: string;
  topicId: string;
  topicName: string;
  itemCount: number;
  totalTimeSaved: number;
  deliveredVia: string | null;
  deliveredAt: string | null;
  periodStart: string;
  periodEnd: string;
  status: "pending" | "summarizing" | "delivered" | "failed";
  errorMessage: string | null;
  createdAt: string;
}

export interface DigestDetail extends Digest {
  items: DigestItem[];
}

export interface DigestsPage {
  digests: Digest[];
  nextCursor: string | null;
}

export async function getDigests(cursor?: string): Promise<DigestsPage> {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor) params.set("cursor", cursor);
  return apiFetch<DigestsPage>(`/digests?${params}`);
}

export async function getDigest(id: string): Promise<DigestDetail> {
  return apiFetch<DigestDetail>(`/digests/${id}`);
}

export async function retryDigest(id: string): Promise<void> {
  await apiFetch(`/digests/${id}/retry`, { method: "POST" });
}

export async function triggerDigest(topicId: string): Promise<void> {
  await apiFetch(`/digests/trigger/${topicId}`, { method: "POST" });
}

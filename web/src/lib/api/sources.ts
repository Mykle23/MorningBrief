import { apiFetch } from "./client";

export interface Source {
  id: string;
  pluginName: string;
  externalId: string;
  displayName: string;
  isActive: boolean;
  lastFetchedAt: string | null;
  thumbnail: string | null;
  createdAt: string;
}

export interface SourceValidation {
  isValid: boolean;
  name?: string;
  externalId?: string;
  thumbnail?: string;
  error?: string;
}

export async function getSources(): Promise<Source[]> {
  return apiFetch<Source[]>("/sources");
}

export async function validateSource(
  pluginName: string,
  input: string,
): Promise<SourceValidation> {
  return apiFetch<SourceValidation>("/sources/validate", {
    method: "POST",
    body: JSON.stringify({ pluginName, input }),
  });
}

export async function subscribeToSource(
  pluginName: string,
  externalId: string,
  displayName: string,
  thumbnail?: string,
): Promise<Source> {
  return apiFetch<Source>("/sources/subscribe", {
    method: "POST",
    body: JSON.stringify({ pluginName, externalId, displayName, thumbnail }),
  });
}

export async function unsubscribeFromSource(sourceId: string): Promise<void> {
  await apiFetch(`/sources/${sourceId}/unsubscribe`, { method: "DELETE" });
}

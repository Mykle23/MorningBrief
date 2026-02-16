import { apiFetch } from "./client";

export interface DeliveryStatus {
  telegram: {
    linked: boolean;
    chatId: string | null;
  };
}

export interface TelegramLink {
  url: string;
}

export async function getDeliveryStatus(): Promise<DeliveryStatus> {
  return apiFetch<DeliveryStatus>("/delivery/status");
}

export async function getTelegramLink(): Promise<TelegramLink> {
  return apiFetch<TelegramLink>("/delivery/telegram/link");
}

export async function unlinkTelegram(): Promise<void> {
  await apiFetch("/delivery/telegram/unlink", { method: "DELETE" });
}

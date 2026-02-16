import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  topics: {
    all: ["topics"] as const,
    detail: (id: string) => ["topics", id] as const,
    sources: (topicId: string) => ["topics", topicId, "sources"] as const,
  },
  sources: {
    all: ["sources"] as const,
  },
  digests: {
    all: ["digests"] as const,
    list: (cursor?: string) => ["digests", "list", cursor] as const,
    detail: (id: string) => ["digests", id] as const,
  },
  delivery: {
    status: ["delivery", "status"] as const,
    telegramLink: ["delivery", "telegram", "link"] as const,
  },
} as const;

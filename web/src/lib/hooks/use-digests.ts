import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "../query-client";
import { getDigests, getDigest, retryDigest, triggerDigest } from "../api/digests";

export function useDigests() {
  return useInfiniteQuery({
    queryKey: queryKeys.digests.all,
    queryFn: ({ pageParam }) => getDigests(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export function useDigest(id: string) {
  return useQuery({
    queryKey: queryKeys.digests.detail(id),
    queryFn: () => getDigest(id),
    enabled: !!id,
  });
}

export function useRetryDigest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => retryDigest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.digests.all });
    },
  });
}

export function useTriggerDigest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (topicId: string) => triggerDigest(topicId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.digests.all });
    },
  });
}

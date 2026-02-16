import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-client";
import {
  getSources,
  validateSource,
  subscribeToSource,
  unsubscribeFromSource,
} from "../api/sources";
import {
  getTopicSources,
  assignSourceToTopic,
  removeSourceFromTopic,
} from "../api/topic-sources";

export function useSources() {
  return useQuery({
    queryKey: queryKeys.sources.all,
    queryFn: getSources,
  });
}

export function useTopicSources(topicId: string) {
  return useQuery({
    queryKey: queryKeys.topics.sources(topicId),
    queryFn: () => getTopicSources(topicId),
    enabled: !!topicId,
  });
}

export function useValidateSource() {
  return useMutation({
    mutationFn: ({ pluginName, input }: { pluginName: string; input: string }) =>
      validateSource(pluginName, input),
  });
}

export function useSubscribeToSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pluginName,
      externalId,
      displayName,
      thumbnail,
    }: {
      pluginName: string;
      externalId: string;
      displayName: string;
      thumbnail?: string;
    }) => subscribeToSource(pluginName, externalId, displayName, thumbnail),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sources.all });
    },
  });
}

export function useUnsubscribeFromSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => unsubscribeFromSource(sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sources.all });
    },
  });
}

export function useAssignSourceToTopic(topicId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => assignSourceToTopic(topicId, sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.topics.sources(topicId),
      });
    },
  });
}

export function useRemoveSourceFromTopic(topicId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => removeSourceFromTopic(topicId, sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.topics.sources(topicId),
      });
    },
  });
}

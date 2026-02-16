import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-client";
import {
  getDeliveryStatus,
  getTelegramLink,
  unlinkTelegram,
} from "../api/delivery";

export function useDeliveryStatus() {
  return useQuery({
    queryKey: queryKeys.delivery.status,
    queryFn: getDeliveryStatus,
  });
}

export function useGetTelegramLink() {
  return useMutation({
    mutationFn: getTelegramLink,
  });
}

export function useUnlinkTelegram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unlinkTelegram,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.delivery.status });
    },
  });
}

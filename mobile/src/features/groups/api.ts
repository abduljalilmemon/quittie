import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/api/client";
import type { Dashboard, GroupDetail, Transfer } from "@/api/types";

export const dashboardKey = ["dashboard"] as const;
export const groupKey = (id: string) => ["groups", id] as const;
export const transfersKey = (id: string) => ["groups", id, "transfers"] as const;

/** Everything the home screen shows, in one call. */
export function useDashboard() {
  return useQuery({ queryKey: dashboardKey, queryFn: () => apiFetch<Dashboard>("/dashboard") });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: groupKey(id),
    queryFn: () => apiFetch<GroupDetail>(`/groups/${encodeURIComponent(id)}`),
  });
}

/** The fewest payments that settle the group. */
export function useTransfers(id: string) {
  return useQuery({
    queryKey: transfersKey(id),
    queryFn: () => apiFetch<{ items: Transfer[] }>(`/groups/${encodeURIComponent(id)}/transfers`),
    select: (data) => data.items,
  });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; emoji: string }) =>
      apiFetch<GroupDetail>("/groups", { method: "POST", body: { name: input.name.trim(), emoji: input.emoji } }),
    onSuccess: (group) => {
      queryClient.setQueryData(groupKey(group.id), group);
      void queryClient.invalidateQueries({ queryKey: dashboardKey });
    },
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/api/client";
import type { InvitePreview, NewInvite } from "@/api/types";
import { dashboardKey } from "@/features/groups/api";

const path = (token: string) => `/invites/${encodeURIComponent(token)}`;

/** The group behind an invite. Works logged out, so the join screen can show it before login. */
export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: ["invites", token],
    queryFn: () => apiFetch<InvitePreview>(path(token), { login: false }),
    gcTime: 0, // the token lets anyone join: don't keep it around
  });
}

export function useAcceptInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => apiFetch<{ group_id: string }>(`${path(token)}/accept`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dashboardKey }),
  });
}

/** A new link for the group each time; older links keep working until they expire. */
export function createInvite(groupId: string) {
  return apiFetch<NewInvite>(`/groups/${encodeURIComponent(groupId)}/invites`, { method: "POST" });
}

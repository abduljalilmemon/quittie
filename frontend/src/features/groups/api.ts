import { apiFetch } from "@/lib/api";

import type { Group, GroupInput, GroupSummary, Invite, InvitePreview } from "./types";

export type GroupSummaryResponse = {
  id: string;
  name: string;
  emoji: string;
  member_count: number;
  your_balance_cents: number;
};

type GroupResponse = {
  id: string;
  name: string;
  emoji: string;
  created_at: string;
  members: { id: string; name: string; balance_cents: number; deleted: boolean }[];
  your_balance_cents: number;
};

export const toGroupSummary = (g: GroupSummaryResponse): GroupSummary => ({
  id: g.id,
  name: g.name,
  emoji: g.emoji,
  memberCount: g.member_count,
  yourBalanceCents: g.your_balance_cents,
});

const toGroup = (r: GroupResponse): Group => ({
  id: r.id,
  name: r.name,
  emoji: r.emoji,
  members: r.members.map((m) => ({
    id: m.id,
    name: m.name,
    balanceCents: m.balance_cents,
    deleted: m.deleted,
  })),
  yourBalanceCents: r.your_balance_cents,
});

const groupPath = (id: string) => `/groups/${encodeURIComponent(id)}`;
const invitePath = (token: string) => `/invites/${encodeURIComponent(token)}`;

/** Your groups, newest first. */
export async function getGroups(): Promise<GroupSummary[]> {
  const { items } = await apiFetch<{ items: GroupSummaryResponse[] }>("/groups");
  return items.map(toGroupSummary);
}

export async function getGroup(id: string): Promise<Group> {
  return toGroup(await apiFetch<GroupResponse>(groupPath(id)));
}

export async function createGroup(body: GroupInput): Promise<Group> {
  return toGroup(await apiFetch<GroupResponse>("/groups", { method: "POST", body }));
}

export async function updateGroup(id: string, body: GroupInput): Promise<Group> {
  return toGroup(await apiFetch<GroupResponse>(groupPath(id), { method: "PATCH", body }));
}

export async function createInvite(groupId: string): Promise<Invite> {
  const r = await apiFetch<{ url: string; expires_at: string }>(`${groupPath(groupId)}/invites`, {
    method: "POST",
  });
  return { url: r.url, expiresAt: r.expires_at };
}

/** Works without login. */
export async function getInvite(token: string): Promise<InvitePreview> {
  const r = await apiFetch<{
    group: { name: string; emoji: string; member_count: number };
    expires_at: string;
  }>(invitePath(token), { login: false });
  return {
    group: { name: r.group.name, emoji: r.group.emoji, memberCount: r.group.member_count },
    expiresAt: r.expires_at,
  };
}

/** Joins the group and returns its id. Fine if you are a member already. */
export async function acceptInvite(token: string): Promise<string> {
  const path = `${invitePath(token)}/accept`;
  return (await apiFetch<{ group_id: string }>(path, { method: "POST" })).group_id;
}

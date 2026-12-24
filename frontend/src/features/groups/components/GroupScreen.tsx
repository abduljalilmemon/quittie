"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Amount } from "@/components/ui/Amount";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadState } from "@/components/ui/LoadState";
import { useAppSession } from "@/features/session/AppSession";
import { useLoad } from "@/lib/useLoad";

import { createInvite, getGroup, updateGroup } from "../api";
import { memberCountText } from "../lib/text";
import type { Group, Invite } from "../types";
import { GroupForm } from "./GroupForm";
import { InvitePanel } from "./InvitePanel";

// /groups/[groupId]: one group from the API, with edit and invite.
export function GroupScreen({ groupId }: { groupId: string }) {
  const load = useCallback(() => getGroup(groupId), [groupId]);
  const { data: group, error, retry, setData } = useLoad(load);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/groups" className="inline-flex text-sm text-accent hover:underline">
        ← All groups
      </Link>
      {group ? (
        <GroupView group={group} onChange={setData} />
      ) : error?.code === "not_found" ? (
        <Card title="Group not found">
          <p className="text-sm text-muted">
            This group doesn&apos;t exist, or you are not a member of it.
          </p>
        </Card>
      ) : (
        <LoadState error={error} retry={retry} />
      )}
    </div>
  );
}

function GroupView({ group, onChange }: { group: Group; onChange: (group: Group) => void }) {
  const [editing, setEditing] = useState(false);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const makeInvite = async () => {
    setInviting(true);
    setInviteError(null);
    try {
      setInvite(await createInvite(group.id));
    } catch (err) {
      setInviteError((err as Error).message);
    } finally {
      setInviting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Group"
        title={
          <span className="flex items-center gap-3">
            <span aria-hidden>{group.emoji}</span>
            <span className="min-w-0 break-words">{group.name}</span>
          </span>
        }
        subtitle={memberCountText(group.members.length)}
        action={
          <>
            <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button type="button" onClick={makeInvite} disabled={inviting}>
              {inviting ? "Making link…" : "Invite"}
            </Button>
          </>
        }
      />
      {inviteError ? <Alert tone="error">{inviteError}</Alert> : null}
      {editing ? (
        <Card title="Edit group">
          <GroupForm
            initial={{ name: group.name, emoji: group.emoji }}
            submitLabel="Save"
            onCancel={() => setEditing(false)}
            onSave={async (input) => {
              onChange(await updateGroup(group.id, input));
              setEditing(false);
            }}
          />
        </Card>
      ) : null}
      {invite ? (
        <InvitePanel key={invite.url} invite={invite} onClose={() => setInvite(null)} />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Balances group={group} />
        <Card title="Expenses">
          <p className="text-sm text-muted">Adding expenses to your groups is coming soon.</p>
        </Card>
      </div>
    </>
  );
}

function Balances({ group }: { group: Group }) {
  const { me } = useAppSession();
  return (
    <Card title="Balances">
      <ul className="space-y-2">
        {group.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
            <Avatar name={m.name} size="sm" />
            <span className="min-w-0 flex-1 text-sm font-medium break-words">
              {m.name}
              {m.id === me?.id ? <span className="ml-1 text-xs text-muted">(you)</span> : null}
            </span>
            <span className="text-right">
              <span className="block text-[11px] text-muted">
                {m.balanceCents > 0 ? "gets back" : m.balanceCents < 0 ? "owes" : "settled"}
              </span>
              <Amount cents={m.balanceCents} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

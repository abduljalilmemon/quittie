"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { LoadState } from "@/components/ui/LoadState";
import { AuthHeader } from "@/features/auth/components/AuthHeader";
import { isLoggedIn } from "@/features/auth/api";
import { forgetInvite, rememberInvite } from "@/features/auth/lib/pendingInvite";
import { ApiError } from "@/lib/api";
import { config } from "@/lib/config";
import { useLoad } from "@/lib/useLoad";

import { acceptInvite, getInvite } from "../api";
import { dayText, memberCountText } from "../lib/text";

// /join/[token]: shows the group (also without login), then joins it.
export function JoinPanel() {
  const { token } = useParams<{ token: string }>();
  if (!config.authEnabled) return <BadInvite text="Invite links don't work in the demo." />;
  return <LiveJoin key={token} token={token} />;
}

function BadInvite({ text }: { text: string }) {
  return (
    <>
      <AuthHeader title="This invite doesn't work" subtitle={text} />
      <ButtonLink href="/dashboard" className="mt-6 w-full">
        Go to Quittie
      </ButtonLink>
    </>
  );
}

function LiveJoin({ token }: { token: string }) {
  const router = useRouter();
  const load = useCallback(async () => {
    const [preview, loggedIn] = await Promise.all([getInvite(token), isLoggedIn()]);
    return { preview, loggedIn };
  }, [token]);
  const { data, error, retry, setData } = useLoad(load);
  const [pending, setPending] = useState(false);
  const [joinError, setJoinError] = useState<ApiError | null>(null);

  const problem = joinError ?? error;
  if (problem?.code === "invite_not_found" || problem?.code === "invite_expired") {
    return <BadInvite text={`${problem.message} Ask for a new one.`} />;
  }
  if (!data) return <LoadState error={error} retry={retry} />;

  const { group, expiresAt } = data.preview;

  const join = async () => {
    setPending(true);
    setJoinError(null);
    try {
      const groupId = await acceptInvite(token);
      forgetInvite();
      setPending(false);
      router.replace(`/groups/${groupId}`);
    } catch (err) {
      setPending(false);
      if (err instanceof ApiError && err.status === 401) setData({ ...data, loggedIn: false });
      setJoinError(err instanceof ApiError ? err : new ApiError(0, "error", "Something went wrong."));
    }
  };

  return (
    <>
      <AuthHeader
        icon={group.emoji}
        title={`Join ${group.name}`}
        subtitle={`${memberCountText(group.memberCount)} · invite valid until ${dayText(expiresAt)}`}
      />
      <div className="mt-6 space-y-3">
        {joinError ? <Alert tone="error">{joinError.message}</Alert> : null}
        {data.loggedIn ? (
          <>
            <Button type="button" onClick={join} disabled={pending} className="w-full">
              {pending ? "Joining…" : "Join group"}
            </Button>
            <ButtonLink
              href="/dashboard"
              variant="secondary"
              className="w-full"
              onClick={forgetInvite}
            >
              Not now
            </ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink
              href="/signup"
              className="w-full"
              onClick={() => rememberInvite(token, expiresAt)}
            >
              Sign up to join
            </ButtonLink>
            <ButtonLink
              href="/login"
              variant="secondary"
              className="w-full"
              onClick={() => rememberInvite(token, expiresAt)}
            >
              Log in to join
            </ButtonLink>
          </>
        )}
      </div>
    </>
  );
}

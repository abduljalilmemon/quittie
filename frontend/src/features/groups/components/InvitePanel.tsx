"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";

import { dayText } from "../lib/text";
import type { Invite } from "../types";

// The new invite link, with a copy button.
export function InvitePanel({ invite, onClose }: { invite: Invite; onClose: () => void }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied(true);
    } catch {
      setCopied(false); // the browser refused, for example without https
    }
  };

  return (
    <Card title="Invite link">
      <div className="space-y-4">
        <FormField
          label="Link"
          readOnly
          value={invite.url}
          onFocus={(e) => e.target.select()}
          hint={`Anyone with this link can join until ${dayText(invite.expiresAt)}. Share it only with people you want in the group.`}
        />
        <div className="flex gap-3">
          <Button type="button" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
        {copied === false ? (
          <Alert tone="error">Copying didn&apos;t work. Select the link and copy it yourself.</Alert>
        ) : null}
      </div>
    </Card>
  );
}

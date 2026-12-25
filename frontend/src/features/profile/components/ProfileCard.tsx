"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { useAppSession } from "@/features/session/AppSession";
import { checkName } from "@/lib/checkName";
import { config } from "@/lib/config";
import { useForm, type FieldErrors } from "@/lib/useForm";

import type { Me } from "../types";
import { PaymentVisibilityNotice } from "./PaymentVisibilityNotice";

type ProfileValues = { name: string; paypalMe: string };

// Same rules as PATCH /me in docs/api.md.
function validateProfile({ name, paypalMe }: ProfileValues): FieldErrors<ProfileValues> {
  const errors: FieldErrors<ProfileValues> = { name: checkName(name, "Enter your name.") };
  if (paypalMe.trim() && !/^[A-Za-z0-9]{1,64}$/.test(paypalMe.trim())) {
    errors.paypalMe = "Only letters and digits, without “paypal.me/”.";
  }
  return errors;
}

function EditProfileForm({ me, onDone }: { me: Me; onDone: (saved: boolean) => void }) {
  const { saveMe } = useAppSession();
  const { formError, pending, field, onSubmit } = useForm<ProfileValues>(
    { name: me.name, paypalMe: me.paypalMe ?? "" },
    validateProfile,
    async ({ name, paypalMe }) => {
      await saveMe({ name: name.trim(), paypalMe: paypalMe.trim() || null });
      onDone(true);
    },
  );
  return (
    <form onSubmit={onSubmit} noValidate className="w-full space-y-4 text-left">
      <FormField label="Name" autoComplete="name" {...field("name")} />
      <FormField
        label="PayPal.me name"
        placeholder="yourname"
        autoCapitalize="none"
        spellCheck={false}
        hint="Leave empty to remove it."
        {...field("paypalMe")}
      />
      <PaymentVisibilityNotice />
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ProfileCard() {
  const { me } = useAppSession();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <section className="glass glow-edge flex flex-col items-center gap-4 rounded-3xl p-6 text-center sm:flex-row sm:p-8 sm:text-left">
      {me && editing ? (
        <EditProfileForm
          me={me}
          onDone={(ok) => {
            setEditing(false);
            setSaved(ok);
          }}
        />
      ) : (
        <>
          <Avatar
            name={me?.name ?? "…"}
            size="lg"
            className="shadow-[0_0_40px_rgb(34_211_238/0.45)]"
          />
          <div className="w-full min-w-0 flex-1">
            <h2 className="text-gradient text-2xl font-bold break-words">
              {me?.name ?? "Loading…"}
            </h2>
            <p className="text-sm break-words text-muted">{me?.email}</p>
            {saved ? (
              <p role="status" className="mt-2 text-sm text-emerald-300">
                {config.authEnabled ? "Profile saved." : "Saved on this page only (demo)."}
              </p>
            ) : null}
          </div>
          <Button type="button" variant="secondary" disabled={!me} onClick={() => setEditing(true)}>
            Edit profile
          </Button>
        </>
      )}
    </section>
  );
}

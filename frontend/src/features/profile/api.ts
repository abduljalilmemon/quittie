import { ApiError, apiFetch } from "@/lib/api";

import type { Me, MeUpdate } from "./types";

type MeResponse = {
  id: string;
  name: string;
  email: string | null;
  paypal_me: string | null;
};

const toMe = (r: MeResponse): Me => ({
  id: r.id,
  name: r.name,
  email: r.email,
  paypalMe: r.paypal_me,
});

export async function getMe(): Promise<Me> {
  return toMe(await apiFetch<MeResponse>("/me"));
}

export async function updateMe(update: MeUpdate): Promise<Me> {
  const body = { name: update.name, paypal_me: update.paypalMe };
  try {
    return toMe(await apiFetch<MeResponse>("/me", { method: "PATCH", body }));
  } catch (err) {
    if (!(err instanceof ApiError) || !err.fields.paypal_me) throw err;
    // The form calls this field paypalMe.
    const { paypal_me: paypalMe, ...fields } = err.fields;
    throw new ApiError(err.status, err.code, err.message, { ...fields, paypalMe });
  }
}

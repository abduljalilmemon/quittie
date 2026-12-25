import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/api/client";
import type { Me } from "@/api/types";

export const meKey = ["me"] as const;

/** The logged-in user from GET /me. Holds the email and bank details: keep it in memory only. */
export function useMe() {
  return useQuery({ queryKey: meKey, queryFn: () => apiFetch<Me>("/me") });
}

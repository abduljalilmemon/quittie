import { useInfiniteQuery } from "@tanstack/react-query";

import { apiFetch } from "@/api/client";
import type { Expense, Page } from "@/api/types";

const PAGE_SIZE = 20;

export const expensesKey = (groupId: string) => ["groups", groupId, "expenses"] as const;

/** A group's expenses, newest first, one page of 20 at a time. */
export function useGroupExpenses(groupId: string) {
  return useInfiniteQuery({
    queryKey: expensesKey(groupId),
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (pageParam) query.set("cursor", pageParam);
      return apiFetch<Page<Expense>>(`/groups/${encodeURIComponent(groupId)}/expenses?${query}`);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  });
}

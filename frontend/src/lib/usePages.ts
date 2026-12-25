"use client";

import { useState } from "react";

import { useLoad } from "./useLoad";

export type Page<T> = { items: T[]; nextCursor: string | null };

/** useLoad for a list in pages. `load` must be stable; without a cursor it loads the first page. */
export function usePages<T>(load: (cursor?: string) => Promise<Page<T>>) {
  const { data, error, retry, setData } = useLoad<Page<T>>(load);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  const loadMore = async () => {
    const cursor = data?.nextCursor;
    if (!cursor) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const next = await load(cursor);
      // Only add it to the list it belongs to: a reload may have replaced the list meanwhile.
      setData((d) =>
        d?.nextCursor === cursor
          ? { items: [...d.items, ...next.items], nextCursor: next.nextCursor }
          : d,
      );
    } catch (err) {
      setMoreError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  return { data, error, retry, loadMore, loadingMore, moreError };
}

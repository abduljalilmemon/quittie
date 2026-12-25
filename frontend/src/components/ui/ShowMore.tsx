import { Alert } from "./Alert";
import { Button } from "./Button";

type Props = {
  data: { nextCursor: string | null } | null;
  loadMore: () => void;
  loadingMore: boolean;
  moreError: string | null;
};

// "Show more" under a list from usePages. Nothing if there is no next page.
export function ShowMore({ data, loadMore, loadingMore, moreError }: Props) {
  if (!data?.nextCursor) return null;
  return (
    <div className="mt-4 space-y-3">
      {moreError ? <Alert tone="error">{moreError}</Alert> : null}
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={loadingMore}
        onClick={loadMore}
      >
        {loadingMore ? "Loading…" : "Show more"}
      </Button>
    </div>
  );
}

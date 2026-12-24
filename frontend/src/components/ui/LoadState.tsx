import { Alert } from "./Alert";
import { Button } from "./Button";

// What to show while useLoad has no data: a placeholder, or the error with a retry button.
export function LoadState({ error, retry }: { error: Error | null; retry: () => void }) {
  if (!error) {
    return (
      <div role="status" className="h-32 animate-pulse rounded-2xl bg-white/5">
        <span className="sr-only">Loading…</span>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <Alert tone="error">{error.message}</Alert>
      <Button type="button" variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

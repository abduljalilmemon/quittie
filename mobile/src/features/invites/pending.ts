// An invite opened while logged out. The join screen keeps it here, the user logs in or signs
// up, and the home screen opens the invite again. Memory only: a token lets anyone join.

let pending: string | null = null;

export function rememberInvite(token: string): void {
  pending = token;
}

/** The remembered invite, once: reading it forgets it. */
export function takePendingInvite(): string | null {
  const token = pending;
  pending = null;
  return token;
}

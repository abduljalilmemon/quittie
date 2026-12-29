/** "Good morning" until 12, "Good afternoon" until 18, then "Good evening" (the phone's local time). */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

/** The headline of the totals card for a net balance in cents. */
export function netHeadline(netCents: number): string {
  if (netCents > 0) return "Overall, you are owed";
  if (netCents < 0) return "Overall, you owe";
  return "You're all settled";
}

export function memberCountText(count: number): string {
  return count === 1 ? "1 member" : `${count} members`;
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

/** "2026-12-31T10:00:00Z" -> "31 December", in the user's time zone. */
export function dayText(timestamp: string): string {
  return dayFormat.format(new Date(timestamp));
}

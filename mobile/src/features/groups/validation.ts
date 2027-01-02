const MAX_GROUP_NAME_LENGTH = 50; // the backend's limit

/** Emoji to pick from when making a group. The backend accepts any single emoji. */
export const GROUP_EMOJI = ["👥", "🏠", "✈️", "🍕", "🎉", "🏖️", "🎓", "🚗", "⚽", "🛒"] as const;

export function checkGroupName(name: string): string | undefined {
  const length = Array.from(name.trim()).length; // characters, not UTF-16 units
  if (!length) return "Give the group a name.";
  if (length > MAX_GROUP_NAME_LENGTH) return `Use at most ${MAX_GROUP_NAME_LENGTH} characters.`;
  return undefined;
}

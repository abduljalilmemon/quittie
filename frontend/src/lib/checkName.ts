/** The backend's rule for user and group names: 1 to 50 characters. */
export function checkName(name: string, emptyMessage: string): string | undefined {
  const length = [...name.trim()].length;
  if (!length) return emptyMessage;
  if (length > 50) return "Use at most 50 characters.";
  return undefined;
}

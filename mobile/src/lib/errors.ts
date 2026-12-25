/** An error with a message that is safe and useful to show the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

const FALLBACK = "Something went wrong. Please try again.";

/** The text to show for any thrown value. Unknown errors never leak their details. */
export function messageOf(error: unknown): string {
  return error instanceof AppError ? error.message : FALLBACK;
}

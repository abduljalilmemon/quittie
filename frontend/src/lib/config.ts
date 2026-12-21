// App-wide settings read from environment variables.
// NEXT_PUBLIC_* values are built into the browser bundle: never put secrets here.
export const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
} as const;

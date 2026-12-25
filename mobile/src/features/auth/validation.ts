// Quick checks before a form is sent. They only give fast feedback: Supabase and the backend
// check everything again. Same rules and words as the web app.

export const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 50; // the backend's limit for names

// Simple shape check (something@something.tld).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Errors<K extends string> = Partial<Record<K, string>>;

export function hasErrors(errors: Errors<string>): boolean {
  return Object.values(errors).some(Boolean);
}

export function checkEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return "Enter your email.";
  if (!EMAIL_PATTERN.test(value)) return "Enter a valid email address.";
  return undefined;
}

export function checkName(name: string): string | undefined {
  const length = Array.from(name.trim()).length; // count characters, not UTF-16 units
  if (!length) return "Enter your name.";
  if (length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
  return undefined;
}

/** For a new password (sign up, reset). */
export function checkNewPassword(password: string, confirm: string): Errors<"password" | "confirm"> {
  const errors: Errors<"password" | "confirm"> = {};
  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (!password.trim()) {
    errors.password = "A password can't be only spaces."; // web issue #47
  }
  if (confirm !== password) errors.confirm = "Passwords do not match.";
  return errors;
}

export function checkLogin(email: string, password: string): Errors<"email" | "password"> {
  const errors: Errors<"email" | "password"> = {};
  const emailError = checkEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export function checkSignup(values: {
  name: string;
  email: string;
  password: string;
  confirm: string;
}): Errors<"name" | "email" | "password" | "confirm"> {
  const errors: Errors<"name" | "email" | "password" | "confirm"> = {};
  const nameError = checkName(values.name);
  if (nameError) errors.name = nameError;
  const emailError = checkEmail(values.email);
  if (emailError) errors.email = emailError;
  return { ...errors, ...checkNewPassword(values.password, values.confirm) };
}

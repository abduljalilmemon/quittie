import { toAppError } from "./messages";

describe("toAppError", () => {
  it("turns known Supabase codes into the same words as the web app", () => {
    const error = toAppError({ code: "invalid_credentials", name: "AuthApiError" });
    expect(error.message).toBe("Email or password is wrong.");
    expect(error.code).toBe("invalid_credentials");
  });

  it("explains a link opened on another device", () => {
    expect(toAppError({ code: "bad_code_verifier", name: "AuthApiError" }).message).toBe(
      "Open the link on the phone where you asked for it.",
    );
  });

  it("says when the login service can't be reached", () => {
    const error = toAppError({ code: undefined, name: "AuthRetryableFetchError" });
    expect(error.code).toBe("network_error");
  });

  it("never shows Supabase's own text for unknown errors", () => {
    expect(toAppError({ code: "something_new", name: "AuthApiError" }).message).toBe(
      "Something went wrong. Please try again.",
    );
  });
});

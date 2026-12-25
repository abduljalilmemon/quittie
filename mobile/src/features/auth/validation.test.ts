import { checkEmail, checkLogin, checkName, checkNewPassword, checkSignup, hasErrors } from "./validation";

describe("checkEmail", () => {
  it.each([
    ["", "Enter your email."],
    ["   ", "Enter your email."],
    ["sara", "Enter a valid email address."],
    ["sara@example", "Enter a valid email address."],
    ["sa ra@example.com", "Enter a valid email address."],
  ])("rejects %p", (email, message) => {
    expect(checkEmail(email)).toBe(message);
  });

  it("accepts a normal address, with spaces around it", () => {
    expect(checkEmail(" sara@example.com ")).toBeUndefined();
  });
});

describe("checkName", () => {
  it("needs 1 to 50 characters, counted as people see them", () => {
    expect(checkName("  ")).toBe("Enter your name.");
    expect(checkName("Ömer")).toBeUndefined();
    expect(checkName("é".repeat(50))).toBeUndefined();
    expect(checkName("a".repeat(51))).toBe("Use at most 50 characters.");
  });
});

describe("checkNewPassword", () => {
  it("needs 8 characters", () => {
    expect(checkNewPassword("short", "short").password).toBe("Use at least 8 characters.");
  });

  it("rejects a password made of spaces (web issue #47)", () => {
    expect(checkNewPassword("        ", "        ").password).toBe("A password can't be only spaces.");
  });

  it("needs both fields to match", () => {
    expect(checkNewPassword("password12", "password13").confirm).toBe("Passwords do not match.");
    expect(checkNewPassword("password12", "password12")).toEqual({});
  });
});

describe("checkLogin and checkSignup", () => {
  it("only asks for a password on login, without length rules", () => {
    expect(checkLogin("sara@example.com", "x")).toEqual({});
    expect(checkLogin("sara@example.com", "").password).toBe("Enter your password.");
  });

  it("checks every sign-up field at once", () => {
    const errors = checkSignup({ name: "", email: "x", password: "123", confirm: "" });
    expect(Object.keys(errors).sort()).toEqual(["confirm", "email", "name", "password"]);
    expect(hasErrors(errors)).toBe(true);
    expect(
      hasErrors(checkSignup({ name: "Sara", email: "sara@example.com", password: "password12", confirm: "password12" })),
    ).toBe(false);
  });
});

import { checkGroupName, GROUP_EMOJI } from "./validation";

describe("checkGroupName", () => {
  it("needs a name", () => {
    expect(checkGroupName("")).toBe("Give the group a name.");
    expect(checkGroupName("   ")).toBe("Give the group a name.");
  });
  it("allows up to 50 characters, counting emoji as one", () => {
    expect(checkGroupName("Flat 4B")).toBeUndefined();
    expect(checkGroupName("🏠".repeat(50))).toBeUndefined();
    expect(checkGroupName("x".repeat(51))).toBe("Use at most 50 characters.");
  });
  it("ignores spaces around the name", () => {
    expect(checkGroupName(`  ${"x".repeat(50)}  `)).toBeUndefined();
  });
});

it("offers the backend's default emoji first", () => {
  expect(GROUP_EMOJI[0]).toBe("👥");
  expect(new Set(GROUP_EMOJI).size).toBe(GROUP_EMOJI.length);
});

import { greeting, netHeadline } from "./greeting";

const at = (hour: number) => new Date(2026, 11, 25, hour, 30);

describe("greeting", () => {
  it.each([
    [5, "Good morning"],
    [11, "Good morning"],
    [12, "Good afternoon"],
    [17, "Good afternoon"],
    [18, "Good evening"],
    [23, "Good evening"],
    [2, "Good evening"],
  ])("at %i:30 says %s", (hour, text) => {
    expect(greeting(at(hour))).toBe(text);
  });
});

describe("netHeadline", () => {
  it("follows the sign of the net balance", () => {
    expect(netHeadline(2430)).toBe("Overall, you are owed");
    expect(netHeadline(-1)).toBe("Overall, you owe");
    expect(netHeadline(0)).toBe("You're all settled");
  });
});

import type { Transfer } from "@/api/types";

import { nameFor, transferCentsFor, transferText } from "./people";

const me = { id: "a1", name: "Sara" };
const jonas = { id: "b2", name: "Jonas" };
const lena = { id: "c3", name: "Lena" };
const pay = (from: typeof me, to: typeof me): Transfer => ({ from_user: from, to_user: to, amount_cents: 1820 });

describe("nameFor", () => {
  it("says You for the logged-in user", () => {
    expect(nameFor(me, "a1")).toBe("You");
  });
  it("uses the name for everyone else, and while /me is still loading", () => {
    expect(nameFor(jonas, "a1")).toBe("Jonas");
    expect(nameFor(me, undefined)).toBe("Sara");
  });
});

describe("transferText and transferCentsFor", () => {
  it("you pay: negative", () => {
    expect(transferText(pay(me, jonas), "a1")).toBe("You owe Jonas");
    expect(transferCentsFor(pay(me, jonas), "a1")).toBe(-1820);
  });
  it("you get paid: positive", () => {
    expect(transferText(pay(jonas, me), "a1")).toBe("Jonas owes you");
    expect(transferCentsFor(pay(jonas, me), "a1")).toBe(1820);
  });
  it("between two others: 0", () => {
    expect(transferText(pay(lena, jonas), "a1")).toBe("Lena owes Jonas");
    expect(transferCentsFor(pay(lena, jonas), "a1")).toBe(0);
  });
});

import { expiresText, parseInviteToken, shareMessage } from "./links";

const token = "q8Xn4Lk2_Zp-0wRtYb7Cd1EfGhJ9";

describe("parseInviteToken", () => {
  it("takes the token from a full link", () => {
    expect(parseInviteToken(`https://quittie.vercel.app/join/${token}`)).toBe(token);
    expect(parseInviteToken(`  https://x.de/join/${token}/  `)).toBe(token);
    expect(parseInviteToken(`https://x.de/join/${token}?utm=wa`)).toBe(token);
    expect(parseInviteToken(`quittie://join/${token}`)).toBe(token);
  });

  it("takes the link out of a whole shared message", () => {
    expect(parseInviteToken(`Join "Flat 4B" on Quittie to split costs with us: https://x.de/join/${token}`)).toBe(
      token,
    );
  });

  it("accepts a bare token", () => {
    expect(parseInviteToken(token)).toBe(token);
  });

  it("refuses anything else", () => {
    expect(parseInviteToken("")).toBeNull();
    expect(parseInviteToken("hello")).toBeNull();
    expect(parseInviteToken("https://x.de/groups/123")).toBeNull();
    expect(parseInviteToken("https://x.de/join/short")).toBeNull();
    expect(parseInviteToken(`https://x.de/join/${token}!`)).toBeNull();
  });
});

describe("expiresText", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  it("counts whole days left, rounding up", () => {
    expect(expiresText("2027-01-01T12:00:00Z", now)).toBe("This link expires in 7 days.");
    expect(expiresText("2026-12-31T18:00:00Z", now)).toBe("This link expires in 7 days.");
    expect(expiresText("2026-12-27T12:00:00Z", now)).toBe("This link expires in 2 days.");
  });
  it("says within a day for the last 24 hours, and expired after", () => {
    expect(expiresText("2026-12-26T11:00:00Z", now)).toBe("This link expires within a day.");
    expect(expiresText("2026-12-25T12:00:00Z", now)).toBe("This link has expired.");
  });
});

it("shareMessage names the group and ends with the link", () => {
  expect(shareMessage("Flat 4B", "https://x.de/join/abc")).toBe(
    'Join "Flat 4B" on Quittie to split costs with us: https://x.de/join/abc',
  );
});

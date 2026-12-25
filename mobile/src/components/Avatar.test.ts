import { initial, toneIndex } from "./Avatar";

describe("initial", () => {
  it.each([
    ["sara", "S"],
    ["  Jonas", "J"],
    ["ömer", "Ö"],
    ["", "?"],
  ])("of %p is %p", (name, expected) => {
    expect(initial(name)).toBe(expected);
  });
});

describe("toneIndex", () => {
  it("gives the same id the same tone every time", () => {
    const id = "7d0f2b1e-0000-4000-8000-000000000001";
    expect(toneIndex(id)).toBe(toneIndex(id));
  });

  it("always picks one of the 4 tones (none of them teal or coral)", () => {
    for (const id of ["a", "b", "zz", "7d0f…", "a91c…"]) {
      expect(toneIndex(id)).toBeGreaterThanOrEqual(0);
      expect(toneIndex(id)).toBeLessThan(4);
    }
  });
});

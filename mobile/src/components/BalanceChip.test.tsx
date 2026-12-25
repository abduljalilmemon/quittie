import { render, screen } from "@testing-library/react-native";

import { BalanceChip } from "./BalanceChip";

const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("BalanceChip", () => {
  it("shows money owed to you with an up arrow and a plus", async () => {
    await render(<BalanceChip cents={4250} />);
    expect(screen.getByLabelText(/You are owed 42,50/)).toBeOnTheScreen();
    expect(plain(screen.getByText(/42,50/).props.children)).toBe("↑ +42,50 €");
  });

  it("shows money you owe with a down arrow and a minus", async () => {
    await render(<BalanceChip cents={-1820} />);
    expect(screen.getByLabelText(/You owe 18,20/)).toBeOnTheScreen();
    expect(plain(screen.getByText(/18,20/).props.children)).toBe("↓ −18,20 €");
  });

  it("says settled at 0", async () => {
    await render(<BalanceChip cents={0} />);
    expect(screen.getByLabelText("Settled")).toBeOnTheScreen();
    expect(screen.getByText("✓ settled")).toBeOnTheScreen();
  });
});

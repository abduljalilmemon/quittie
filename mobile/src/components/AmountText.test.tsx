import { render, screen } from "@testing-library/react-native";

import { colors } from "@/theme";

import { AmountText, balanceColor } from "./AmountText";

describe("balanceColor", () => {
  it("is teal when owed to you, coral when you owe, ink at 0", () => {
    expect(balanceColor(1)).toBe("positive");
    expect(balanceColor(-1)).toBe("negative");
    expect(balanceColor(0)).toBe("ink");
  });
});

describe("AmountText", () => {
  it("colors a signed amount by its sign", async () => {
    await render(<AmountText cents={-1820} signed />);
    expect(screen.getByText(/18,20/)).toHaveStyle({ color: colors.negative });
  });

  it("keeps an unsigned amount in ink, without a sign", async () => {
    await render(<AmountText cents={6420} />);
    const text = screen.getByText(/64,20/);
    expect(text).toHaveStyle({ color: colors.ink });
    expect(text.props.children).not.toMatch(/[+−]/);
  });
});

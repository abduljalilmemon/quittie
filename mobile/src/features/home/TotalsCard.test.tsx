import { render, screen } from "@testing-library/react-native";

import { TotalsCard } from "./TotalsCard";

describe("TotalsCard", () => {
  it("shows the net balance and both sides", async () => {
    await render(<TotalsCard totals={{ owed_to_you_cents: 4250, you_owe_cents: 1820, net_cents: 2430 }} />);
    expect(screen.getByText("Overall, you are owed")).toBeTruthy();
    expect(screen.getByText("+24,30 €")).toBeTruthy();
    expect(screen.getByText("42,50 €")).toBeTruthy();
    expect(screen.getByText("18,20 €")).toBeTruthy();
  });

  it("shows 0 without a sign when everything is settled", async () => {
    await render(<TotalsCard totals={{ owed_to_you_cents: 0, you_owe_cents: 0, net_cents: 0 }} />);
    expect(screen.getByText("You're all settled")).toBeTruthy();
    expect(screen.getAllByText("0,00 €")).toHaveLength(3);
  });
});

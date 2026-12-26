import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react-native";

import type { Dashboard } from "@/api/types";

import { HomeScreen } from "./HomeScreen";

const mockApiFetch = jest.fn();
jest.mock("@/api/client", () => ({
  ApiError: class ApiError extends Error {},
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return { SafeAreaView: View };
});

const sara = { id: "a1", name: "Sara" };
const jonas = { id: "b2", name: "Jonas" };

const dashboard: Dashboard = {
  user: sara,
  totals: { owed_to_you_cents: 4250, you_owe_cents: 1820, net_cents: 2430 },
  groups: [
    { id: "g1", name: "Flat 4B", emoji: "🏠", member_count: 4, your_balance_cents: 4250 },
    { id: "g2", name: "Berlin trip", emoji: "✈️", member_count: 5, your_balance_cents: -1820 },
    { id: "g3", name: "Uni lunch", emoji: "🍕", member_count: 1, your_balance_cents: 0 },
  ],
  transfers: [{ group: { id: "g2", name: "Berlin trip" }, from_user: sara, to_user: jonas, amount_cents: 1820 }],
};

async function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <HomeScreen />
    </QueryClientProvider>,
  );
}

describe("HomeScreen", () => {
  beforeEach(() => mockApiFetch.mockReset());

  it("shows totals, who to pay and the groups from GET /dashboard", async () => {
    mockApiFetch.mockResolvedValue(dashboard);
    await renderHome();

    expect(await screen.findByText("Hi Sara")).toBeTruthy();
    expect(mockApiFetch).toHaveBeenCalledWith("/dashboard");
    expect(screen.getByText("+24,30 €")).toBeTruthy();
    expect(screen.getByText("You owe Jonas")).toBeTruthy();
    expect(screen.getAllByText("−18,20 €")).toHaveLength(2); // the transfer and the Berlin trip row
    expect(screen.getByText("Flat 4B")).toBeTruthy();
    expect(screen.getByText("+42,50 €")).toBeTruthy();
    expect(screen.getByText("1 member")).toBeTruthy();
    expect(screen.getByText("✓ settled")).toBeTruthy();
  });

  it("invites you to make a first group", async () => {
    mockApiFetch.mockResolvedValue({ ...dashboard, groups: [], transfers: [] });
    await renderHome();

    expect(await screen.findByText("No groups yet")).toBeTruthy();
    expect(screen.getByText("Create a group")).toBeTruthy();
    expect(screen.queryByText("Settle up")).toBeNull();
  });

  it("offers to try again when loading fails", async () => {
    const { AppError } = jest.requireActual("@/lib/errors");
    mockApiFetch.mockRejectedValue(new AppError("Can't reach Quittie. Check your connection.", "network_error"));
    await renderHome();

    expect(await screen.findByText("Can't reach Quittie. Check your connection.")).toBeTruthy();
    expect(screen.getByText("Try again")).toBeTruthy();
  });
});

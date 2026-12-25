import type { Method } from "../types";

export const METHODS: Method[] = ["girocode", "paypal", "cash", "other"];

export const methodName: Record<Method, string> = {
  girocode: "Bank transfer",
  paypal: "PayPal",
  cash: "Cash",
  other: "Other",
};

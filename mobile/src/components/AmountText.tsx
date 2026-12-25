import { formatCents, formatSignedCents } from "@/lib/money";
import type { ColorName } from "@/theme";

import { AppText } from "./AppText";

type Props = {
  cents: number;
  /** Show + / − and color by sign: teal when owed to you, coral when you owe. */
  signed?: boolean;
  size?: "regular" | "large";
};

export function balanceColor(cents: number): ColorName {
  if (cents > 0) return "positive";
  if (cents < 0) return "negative";
  return "ink";
}

/** An amount in euro, from integer cents. */
export function AmountText({ cents, signed = false, size = "regular" }: Props) {
  return (
    <AppText
      variant={size === "large" ? "amountLarge" : "amount"}
      color={signed ? balanceColor(cents) : "ink"}
    >
      {signed ? formatSignedCents(cents) : formatCents(cents)}
    </AppText>
  );
}

import type { GroupSummary } from "../types";

/** Adds up the positive and the negative balances of your groups (docs/api.md, "Dashboard"). */
export function groupTotals(groups: GroupSummary[]) {
  let owedToYou = 0;
  let youOwe = 0;
  for (const { yourBalanceCents: cents } of groups) {
    if (cents > 0) owedToYou += cents;
    else youOwe -= cents;
  }
  return { owedToYou, youOwe, net: owedToYou - youOwe };
}

import { Amount } from "@/components/ui/Amount";
import { myShareOf } from "@/lib/demo/balances";
import { ME, categoryLabels, displayName, groupById, type Expense } from "@/lib/demo/data";
import { formatCents } from "@/lib/money";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });

// One expense in a list: date, title, who paid, and what it means for you.
export function ExpenseRow({ expense: e, showGroup = true }: { expense: Expense; showGroup?: boolean }) {
  const [day, month] = dateFormat.format(new Date(`${e.date}T12:00:00`)).split(" ");
  const share = myShareOf(e);
  const involved = e.paidBy === ME || e.splitBetween.includes(ME);
  const category = categoryLabels[e.category];

  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-ocean-950/40 leading-none">
        <span className="font-display text-sm font-bold">{day}</span>
        <span className="mt-0.5 text-[10px] text-muted uppercase">{month}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="text-sm">
            {category.icon}
          </span>
          <span className="truncate font-medium">{e.title}</span>
        </span>
        <span className="block truncate text-xs text-muted">
          {displayName(e.paidBy)} paid {formatCents(e.amountCents)}
          {showGroup ? ` · ${groupById(e.groupId)?.name ?? ""}` : ""}
        </span>
      </span>
      <span className="shrink-0 text-right">
        {involved ? (
          <>
            <span className="block text-[10px] text-muted">
              {share > 0 ? "you lent" : share < 0 ? "you borrowed" : "even"}
            </span>
            <Amount cents={share} className="text-sm" />
          </>
        ) : (
          <span className="text-xs text-muted">not involved</span>
        )}
      </span>
    </li>
  );
}

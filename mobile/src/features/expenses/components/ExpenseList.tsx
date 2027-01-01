import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { LoadState } from "@/components/LoadState";
import { colors, space } from "@/theme";

import { useGroupExpenses } from "../api";
import { byDay, dayLabel } from "../format";
import { ExpenseRow } from "./ExpenseRow";

/** The group's expenses by day, newest first, with "Show older" for the next page. */
export function ExpenseList({ groupId, meId }: { groupId: string; meId: string | undefined }) {
  const expenses = useGroupExpenses(groupId);
  const items = expenses.data?.pages.flatMap((page) => page.items) ?? [];

  if (expenses.isPending || expenses.isError) {
    return <LoadState pending={expenses.isPending} error={expenses.error} onRetry={() => void expenses.refetch()} />;
  }

  if (items.length === 0) {
    return (
      <Card>
        <AppText color="muted">No expenses yet. Adding them comes with the next update of the app.</AppText>
      </Card>
    );
  }

  return (
    <View style={styles.list}>
      {byDay(items).map((day) => (
        <View key={day.date} style={styles.day}>
          <AppText variant="label" color="muted" accessibilityRole="header">
            {dayLabel(day.date)}
          </AppText>
          <Card style={styles.card}>
            {day.items.map((expense, index) => (
              <View key={expense.id} style={index > 0 && styles.divider}>
                <ExpenseRow expense={expense} meId={meId} />
              </View>
            ))}
          </Card>
        </View>
      ))}
      {expenses.hasNextPage ? (
        <Button
          label="Show older"
          variant="outline"
          onPress={() => void expenses.fetchNextPage()}
          loading={expenses.isFetchingNextPage}
        />
      ) : null}
      {expenses.isFetchNextPageError ? (
        <AppText color="negative" style={styles.center}>
          {"Couldn't load more. Try again."}
        </AppText>
      ) : null}
      {expenses.isRefetching && !expenses.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.lg },
  day: { gap: space.sm },
  card: { paddingVertical: space.xs, paddingHorizontal: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  center: { textAlign: "center" },
});

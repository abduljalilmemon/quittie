import { StyleSheet, View } from "react-native";

import { AmountText } from "@/components/AmountText";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { BalanceChip } from "@/components/BalanceChip";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { colors, radius, space } from "@/theme";

// A preview of the design on a real phone, until login and the home screen arrive (next PR).
// Sample values only: nothing here comes from the API yet.
export default function PreviewScreen() {
  return (
    <Screen>
      <View style={styles.hero}>
        <AppText variant="caption" color="onInkMuted">
          Split the bill. Stay quitt.
        </AppText>
        <AppText variant="display" color="onInk">
          Quittie
        </AppText>
        <AppText color="onInkMuted">The mobile app is on its way.</AppText>
      </View>

      <Card style={styles.stack}>
        <AppText variant="heading">Balances</AppText>
        <View style={styles.row}>
          <Avatar id="sample-a" name="Sara" />
          <AppText style={styles.grow}>Sara</AppText>
          <AmountText cents={4250} signed />
        </View>
        <View style={styles.row}>
          <Avatar id="sample-b" name="Jonas" />
          <AppText style={styles.grow}>Jonas</AppText>
          <AmountText cents={-1820} signed />
        </View>
        <View style={styles.chips}>
          <BalanceChip cents={4250} />
          <BalanceChip cents={-1820} />
          <BalanceChip cents={0} />
        </View>
      </Card>

      <Card style={styles.stack}>
        <TextField label="Amount" placeholder="12,34" keyboardType="decimal-pad" />
        <Button label="Add expense" />
        <Button label="Invite" variant="secondary" />
        <Button label="✓ I've paid" variant="settle" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.ink,
    borderRadius: radius.xl,
    padding: space.xxl,
    gap: space.xs,
  },
  stack: { gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  grow: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});

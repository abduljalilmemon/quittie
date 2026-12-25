import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { space } from "@/theme";

/** For developers: shown instead of the app when mobile/.env.local is missing or wrong. */
export function ConfigMissing({ problems }: { problems: string[] }) {
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        Settings needed
      </AppText>
      <AppText color="muted">
        Copy mobile/.env.example to mobile/.env.local, fill it in, then restart npm start.
      </AppText>
      <Card style={styles.list}>
        {problems.map((problem) => (
          <View key={problem} style={styles.row}>
            <AppText color="negative">•</AppText>
            <AppText variant="caption" style={styles.text}>
              {problem}
            </AppText>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: "row", gap: space.sm },
  text: { flex: 1 },
});

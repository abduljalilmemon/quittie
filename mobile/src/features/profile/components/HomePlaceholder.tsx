import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormAlert } from "@/components/FormAlert";
import { Screen } from "@/components/Screen";
import { logOut } from "@/features/auth/api";
import { messageOf } from "@/lib/errors";
import { useAction } from "@/lib/useAction";
import { useIsSlow } from "@/lib/useIsSlow";
import { colors, radius, space } from "@/theme";

import { useMe } from "../api";

/** Proves the whole path works: Supabase login → token → our backend → GET /me. */
export function HomePlaceholder() {
  const me = useMe();
  const slow = useIsSlow(me.isPending);
  const logout = useAction(logOut);

  return (
    <Screen>
      <View style={styles.hero}>
        <AppText variant="caption" color="onInkMuted">
          Welcome back
        </AppText>
        <AppText variant="display" color="onInk" accessibilityRole="header">
          {me.data ? `Hi ${me.data.name}` : "Hi"}
        </AppText>
        <AppText color="onInkMuted">Your groups and balances arrive with the next update.</AppText>
      </View>

      {me.isPending ? (
        <Card style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          {slow ? (
            <AppText color="muted" style={styles.centerText}>
              Waking up the server. The first visit after a quiet while takes up to a minute.
            </AppText>
          ) : null}
        </Card>
      ) : me.isError ? (
        <Card style={styles.stack}>
          <FormAlert message={messageOf(me.error)} />
          <Button label="Try again" variant="secondary" onPress={() => void me.refetch()} />
        </Card>
      ) : (
        <Card style={styles.row}>
          <Avatar id={me.data.id} name={me.data.name} />
          <View style={styles.grow}>
            <AppText variant="bodyStrong">{me.data.name}</AppText>
            {me.data.email ? (
              <AppText variant="caption" color="muted">
                {me.data.email}
              </AppText>
            ) : null}
          </View>
        </Card>
      )}

      <FormAlert message={logout.error} />
      <Button label="Log out" variant="outline" onPress={() => void logout.run()} loading={logout.pending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, borderRadius: radius.xl, padding: space.xxl, gap: space.xs },
  center: { alignItems: "center", gap: space.md },
  centerText: { textAlign: "center" },
  stack: { gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  grow: { flex: 1, gap: 2 },
});

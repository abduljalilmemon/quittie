import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormAlert } from "@/components/FormAlert";
import { LoadState } from "@/components/LoadState";
import { Screen } from "@/components/Screen";
import { logOut } from "@/features/auth/api";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

import { useMe } from "../api";

/** Your name and email, and log out. Payment details (IBAN, PayPal.me) come with settle-up. */
export function ProfileScreen() {
  const me = useMe();
  const logout = useAction(logOut);

  return (
    <Screen underHeader>
      <LoadState pending={me.isPending} error={me.error} onRetry={() => void me.refetch()} />
      {me.data ? (
        <Card style={styles.row}>
          <Avatar id={me.data.id} name={me.data.name} size={56} />
          <View style={styles.grow}>
            <AppText variant="heading">{me.data.name}</AppText>
            {me.data.email ? (
              <AppText variant="caption" color="muted">
                {me.data.email}
              </AppText>
            ) : null}
          </View>
        </Card>
      ) : null}

      <FormAlert message={logout.error} />
      <Button label="Log out" variant="outline" onPress={() => void logout.run()} loading={logout.pending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  grow: { flex: 1, gap: 2 },
});

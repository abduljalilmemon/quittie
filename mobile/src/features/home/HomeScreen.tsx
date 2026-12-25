import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { LoadState } from "@/components/LoadState";
import { Screen } from "@/components/Screen";
import { useDashboard } from "@/features/groups/api";
import { GroupRow } from "@/features/groups/components/GroupRow";
import { TransferRow } from "@/features/groups/components/TransferRow";
import { takePendingInvite } from "@/features/invites/pending";
import { colors, MIN_TOUCH, space } from "@/theme";

import { greeting } from "./greeting";
import { TotalsCard } from "./TotalsCard";

/** The first screen after login: totals, who to pay or expect money from, and your groups. */
export function HomeScreen() {
  const dashboard = useDashboard();
  const data = dashboard.data;

  // An invite opened before logging in: show it again now.
  useEffect(() => {
    const token = takePendingInvite();
    if (token) router.push({ pathname: "/join/[token]", params: { token } });
  }, []);

  return (
    <Screen onRefresh={() => void dashboard.refetch()} refreshing={dashboard.isRefetching}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          hitSlop={8}
        >
          {data ? <Avatar id={data.user.id} name={data.user.name} /> : <View style={styles.avatarSpace} />}
        </Pressable>
        <View style={styles.grow}>
          <AppText variant="caption" color="muted">
            {greeting()}
          </AppText>
          <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
            {data ? `Hi ${data.user.name}` : "Hi"}
          </AppText>
        </View>
      </View>

      <LoadState pending={dashboard.isPending} error={dashboard.error} onRetry={() => void dashboard.refetch()} />

      {data ? (
        <>
          <TotalsCard totals={data.totals} />

          {data.transfers.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">
                Settle up
              </AppText>
              <Card style={styles.list}>
                {data.transfers.map((transfer, index) => (
                  <View
                    key={`${transfer.group.id}-${transfer.from_user.id}-${transfer.to_user.id}`}
                    style={index > 0 && styles.divider}
                  >
                    <TransferRow transfer={transfer} meId={data.user.id} />
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="heading" accessibilityRole="header">
                Your groups
              </AppText>
              {data.groups.length > 0 ? (
                <Pressable
                  onPress={() => router.push("/groups/new")}
                  accessibilityRole="button"
                  style={styles.link}
                >
                  <AppText variant="label" color="primary">
                    + New group
                  </AppText>
                </Pressable>
              ) : null}
            </View>
            {data.groups.length > 0 ? (
              <Card style={styles.list}>
                {data.groups.map((group, index) => (
                  <View key={group.id} style={index > 0 && styles.divider}>
                    <GroupRow group={group} />
                  </View>
                ))}
              </Card>
            ) : (
              <Card style={styles.empty}>
                <AppText variant="bodyStrong">No groups yet</AppText>
                <AppText color="muted">
                  Make a group for your flat, a trip or a dinner, then invite the others.
                </AppText>
                <Button label="Create a group" onPress={() => router.push("/groups/new")} />
              </Card>
            )}
            <Pressable onPress={() => router.push("/join-group")} accessibilityRole="button" style={styles.joinLink}>
              <AppText variant="label" color="primary">
                Got an invite link? Join a group
              </AppText>
            </Pressable>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  avatarSpace: { width: 44, height: 44 },
  grow: { flex: 1 },
  section: { gap: space.sm + 2 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { minHeight: MIN_TOUCH, justifyContent: "center", paddingLeft: space.md },
  list: { padding: space.xs + 2 },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  empty: { gap: space.md },
  joinLink: { minHeight: MIN_TOUCH, justifyContent: "center", alignSelf: "center" },
});

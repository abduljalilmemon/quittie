import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { LoadState } from "@/components/LoadState";
import { useSession } from "@/features/auth/SessionProvider";
import { membersText } from "@/features/groups/components/GroupRow";
import { messageOf } from "@/lib/errors";
import { colors, radius, space } from "@/theme";

import { useAcceptInvite, useInvitePreview } from "../api";
import { expiresText } from "../links";
import { rememberInvite } from "../pending";

/** Opened by an invite link: shows the group, then joins it (after login, if needed). */
export function JoinScreen({ token }: { token: string }) {
  const insets = useSafeAreaInsets();
  const loggedIn = useSession().session !== null;
  const preview = useInvitePreview(token);
  const accept = useAcceptInvite();
  const group = preview.data?.group;
  // 404 or 410: the link doesn't exist or has expired. Trying again won't change that.
  const gone = preview.error instanceof ApiError && (preview.error.status === 404 || preview.error.status === 410);

  const join = () =>
    accept.mutate(token, {
      onSuccess: ({ group_id }) => router.replace({ pathname: "/groups/[id]", params: { id: group_id } }),
    });

  const logInFirst = (screen: "/login" | "/signup") => {
    rememberInvite(token); // home opens this screen again after login
    router.replace(screen);
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <View style={styles.fill}>
      <StatusBar style="light" />
      {/* Decoration only: the circles from the design. */}
      <View style={[styles.circle, styles.big]} />
      <View style={[styles.circle, styles.sun]} />
      <View style={[styles.circle, styles.mint]} />
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.xxl }]}>
          <LoadState
            pending={preview.isPending}
            error={preview.error}
            onRetry={gone ? undefined : () => void preview.refetch()}
          />
          {preview.error ? <Button label="Close" variant="outline" onPress={leave} /> : null}

          {group && preview.data ? (
            <>
              <View style={styles.badge}>
                <AppText variant="label" color="primaryPressed">
                  {"You're invited"}
                </AppText>
              </View>
              <View style={styles.group}>
                <Avatar id={group.name} name={group.name} label={group.emoji} size={68} shape="square" />
                <View style={styles.grow}>
                  <AppText variant="display" accessibilityRole="header">
                    {group.name}
                  </AppText>
                  <AppText color="muted">{membersText(group.member_count)} already splitting here</AppText>
                </View>
              </View>
              <AppText color="muted">
                {"Join to see the group's expenses and what you owe. Members of a group can see the bank " +
                  "details and PayPal.me name you save for getting paid."}
              </AppText>
              <FormAlert message={accept.error ? messageOf(accept.error) : null} />
              {loggedIn ? (
                <Button label={`Join ${group.name}`} onPress={join} loading={accept.isPending} />
              ) : (
                <>
                  <Button label="Log in to join" onPress={() => logInFirst("/login")} />
                  <Button label="Create an account" variant="secondary" onPress={() => logInFirst("/signup")} />
                </>
              )}
              <Button label="Not now" variant="outline" onPress={leave} />
              <AppText variant="caption" color="muted" style={styles.center}>
                {expiresText(preview.data.expires_at)}
              </AppText>
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.primary },
  scroll: { flexGrow: 1, justifyContent: "flex-end", paddingTop: 220 },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 8,
    borderTopRightRadius: radius.xl + 8,
    padding: space.xxl,
    gap: space.lg,
  },
  circle: { position: "absolute", borderRadius: 999 },
  big: { left: -60, top: 60, width: 220, height: 220, backgroundColor: colors.primaryPressed },
  sun: { right: 40, top: 120, width: 88, height: 88, backgroundColor: colors.settled },
  mint: { right: 150, top: 250, width: 36, height: 36, backgroundColor: colors.positiveOnInk },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  group: { flexDirection: "row", alignItems: "center", gap: space.lg },
  grow: { flex: 1, gap: space.xs },
  center: { textAlign: "center" },
});

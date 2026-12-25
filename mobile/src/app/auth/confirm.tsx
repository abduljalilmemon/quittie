import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { Screen } from "@/components/Screen";
import { useEmailLink } from "@/features/auth/useEmailLink";
import { colors, space } from "@/theme";

/** The sign-up email link opens this: quittie://auth/confirm?code=… */
export default function ConfirmEmailScreen() {
  const link = useEmailLink();

  useEffect(() => {
    if (link.status === "done") router.replace("/");
  }, [link.status]);

  return (
    <Screen>
      <View style={styles.body}>
        {link.status === "failed" || link.status === "none" ? (
          <>
            <AppText variant="title" accessibilityRole="header">
              {"This link didn't work"}
            </AppText>
            <FormAlert message={link.status === "failed" ? link.message : "Open the link from the email we sent you."} />
            <Button label="Back to log in" onPress={() => router.replace("/login")} />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <AppText color="muted">Logging you in…</AppText>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingTop: space.xxxl },
});

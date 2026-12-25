import { router } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { NewPasswordForm } from "@/features/auth/components/NewPasswordForm";
import { useSession } from "@/features/auth/SessionProvider";
import { useEmailLink } from "@/features/auth/useEmailLink";
import { colors, space } from "@/theme";

/** The password-reset email link opens this: quittie://reset-password?code=… */
export default function ResetPasswordScreen() {
  const link = useEmailLink();
  const { session } = useSession();

  let content;
  if (link.status === "working") {
    content = <ActivityIndicator size="large" color={colors.primary} />;
  } else if (link.status === "failed" || session === null) {
    content = (
      <View style={styles.body}>
        <FormAlert message={link.status === "failed" ? link.message : "Open the link from the email we sent you."} />
        <Button label="Ask for a new link" onPress={() => router.replace("/forgot-password")} />
      </View>
    );
  } else {
    content = <NewPasswordForm />;
  }

  return (
    <AuthLayout title="New password" subtitle="Pick one you don't use anywhere else.">
      {content}
      <AppText variant="caption" color="muted">
        Quittie never asks for your password by email or chat.
      </AppText>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg },
});

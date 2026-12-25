import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextLink } from "@/components/TextLink";
import { resendVerification } from "@/features/auth/api";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

/** After sign up: the account needs its email verified before the first login. */
export default function CheckEmailScreen() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const resend = useAction(() => resendVerification(email));

  return (
    <AuthLayout title="Check your email" subtitle="One more step before you can start splitting.">
      <View style={styles.body}>
        <AppText>
          We sent a link to <AppText variant="bodyStrong">{email || "your email"}</AppText>. Open it on this phone to
          finish signing up.
        </AppText>
        <FormAlert message={resend.error} />
        <Button
          label="Send the link again"
          variant="secondary"
          onPress={() => void resend.run()}
          loading={resend.pending}
          disabled={!email}
        />
        <View style={styles.center}>
          <TextLink href="/login" label="Back to log in" />
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg },
  center: { alignItems: "center" },
});

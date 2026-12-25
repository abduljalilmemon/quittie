import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { TextLink } from "@/components/TextLink";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

import { sendResetLink } from "../api";
import { checkEmail } from "../validation";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const send = useAction(async () => {
    await sendResetLink(email);
    setSent(true);
  });

  const submit = () => {
    const found = checkEmail(email);
    setError(found);
    if (!found) void send.run();
  };

  return (
    <View style={styles.form}>
      <AppText variant="title" accessibilityRole="header">
        Forgot your password?
      </AppText>
      {sent ? (
        // Same text whether or not the account exists, so nobody can probe for emails.
        <FormAlert
          tone="info"
          message="If there is an account with this email, we sent it a link. Open it on this phone to choose a new password."
        />
      ) : (
        <AppText color="muted">{"We'll send you a link to choose a new password."}</AppText>
      )}
      <FormAlert message={send.error} />
      <TextField
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError(undefined);
        }}
        error={error}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <Button label={sent ? "Send again" : "Send link"} onPress={submit} loading={send.pending} />
      <View style={styles.center}>
        <TextLink href="/login" label="Back to log in" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  center: { alignItems: "center" },
});

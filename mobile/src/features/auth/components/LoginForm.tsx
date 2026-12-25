import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { TextLink } from "@/components/TextLink";
import { AppError } from "@/lib/errors";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

import { logIn } from "../api";
import { useFieldErrors } from "../useFieldErrors";
import { checkLogin, hasErrors } from "../validation";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { errors, setErrors, clear } = useFieldErrors<"email" | "password">();
  const [unconfirmed, setUnconfirmed] = useState(false);

  // On success the route guard swaps this screen for the home screen: no navigation needed.
  const login = useAction(async () => {
    try {
      await logIn(email, password);
    } catch (error) {
      setUnconfirmed(error instanceof AppError && error.code === "email_not_confirmed");
      throw error;
    }
  });

  const submit = () => {
    const found = checkLogin(email, password);
    setErrors(found);
    if (!hasErrors(found)) void login.run();
  };

  return (
    <View style={styles.form}>
      <AppText variant="title" accessibilityRole="header">
        Log in
      </AppText>
      <FormAlert message={login.error} />
      {unconfirmed ? (
        <Button
          label="Send the link again"
          variant="secondary"
          onPress={() => router.push({ pathname: "/check-email", params: { email: email.trim() } })}
        />
      ) : null}
      <TextField
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clear("email");
        }}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clear("password");
        }}
        error={errors.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <View style={styles.forgot}>
        <TextLink href="/forgot-password" label="Forgot password?" />
      </View>
      <Button label="Log in" onPress={submit} loading={login.pending} />
      <View style={styles.row}>
        <AppText color="muted">New here?</AppText>
        <TextLink href="/signup" label="Create an account" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  forgot: { alignItems: "flex-end", marginTop: -space.md, marginBottom: -space.sm },
  row: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space.xs + 2 },
});

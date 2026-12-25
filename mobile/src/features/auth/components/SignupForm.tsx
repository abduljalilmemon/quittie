import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { TextLink } from "@/components/TextLink";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

import { signUp } from "../api";
import { useFieldErrors } from "../useFieldErrors";
import { checkSignup, hasErrors, MIN_PASSWORD_LENGTH } from "../validation";

type Field = "name" | "email" | "password" | "confirm";

export function SignupForm() {
  const [values, setValues] = useState<Record<Field, string>>({ name: "", email: "", password: "", confirm: "" });
  const { errors, setErrors, clear } = useFieldErrors<Field>();
  const set = (field: Field) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    clear(field);
  };

  const signup = useAction(async () => {
    const loggedIn = await signUp(values.name, values.email, values.password);
    // Logged in right away: the route guard shows the home screen. Otherwise: verify the email first.
    if (!loggedIn) router.replace({ pathname: "/check-email", params: { email: values.email.trim() } });
  });

  const submit = () => {
    const found = checkSignup(values);
    setErrors(found);
    if (!hasErrors(found)) void signup.run();
  };

  return (
    <View style={styles.form}>
      <AppText variant="title" accessibilityRole="header">
        Create an account
      </AppText>
      <FormAlert message={signup.error} />
      <TextField
        label="Your name"
        value={values.name}
        onChangeText={set("name")}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        maxLength={50}
      />
      <TextField
        label="Email"
        value={values.email}
        onChangeText={set("email")}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        value={values.password}
        onChangeText={set("password")}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Password again"
        value={values.confirm}
        onChangeText={set("confirm")}
        error={errors.confirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Create account" onPress={submit} loading={signup.pending} />
      <View style={styles.row}>
        <AppText color="muted">Have an account?</AppText>
        <TextLink href="/login" label="Log in" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  row: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space.xs + 2 },
});

import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { useAction } from "@/lib/useAction";
import { space } from "@/theme";

import { setNewPassword } from "../api";
import { useFieldErrors } from "../useFieldErrors";
import { checkNewPassword, hasErrors, MIN_PASSWORD_LENGTH } from "../validation";

/** Needs a login: the reset link gives one. */
export function NewPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { errors, setErrors, clear } = useFieldErrors<"password" | "confirm">();
  const save = useAction(async () => {
    await setNewPassword(password);
    router.replace("/");
  });

  const submit = () => {
    const found = checkNewPassword(password, confirm);
    setErrors(found);
    if (!hasErrors(found)) void save.run();
  };

  return (
    <View style={styles.form}>
      <AppText variant="title" accessibilityRole="header">
        Choose a new password
      </AppText>
      <FormAlert message={save.error} />
      <TextField
        label="New password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clear("password");
        }}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="New password again"
        value={confirm}
        onChangeText={(text) => {
          setConfirm(text);
          clear("confirm");
        }}
        error={errors.confirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Save password" onPress={submit} loading={save.pending} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
});

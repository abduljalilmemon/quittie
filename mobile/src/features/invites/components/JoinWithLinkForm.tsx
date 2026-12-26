import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { space } from "@/theme";

import { parseInviteToken } from "../links";

/** For invite links that opened in the browser: paste one here to join in the app. */
export function JoinWithLinkForm() {
  const [link, setLink] = useState("");
  const [error, setError] = useState<string>();

  const submit = () => {
    const token = parseInviteToken(link);
    if (!token) {
      setError(link.trim() ? "That doesn't look like a Quittie invite link." : "Paste the invite link.");
      return;
    }
    router.replace({ pathname: "/join/[token]", params: { token } });
  };

  return (
    <View style={styles.form}>
      <AppText color="muted">Someone sent you a link to their group? Paste it here.</AppText>
      <TextField
        label="Invite link"
        placeholder="https://…/join/…"
        value={link}
        onChangeText={(text) => {
          setLink(text);
          setError(undefined);
        }}
        error={error}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label="Show the group" onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.xl },
});

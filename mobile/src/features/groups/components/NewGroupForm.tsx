import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ApiError } from "@/api/client";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { messageOf } from "@/lib/errors";
import { colors, radius, space } from "@/theme";

import { useCreateGroup } from "../api";
import { checkGroupName, GROUP_EMOJI } from "../validation";

export function NewGroupForm() {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState<string>(GROUP_EMOJI[0]);
  const [nameError, setNameError] = useState<string>();
  const create = useCreateGroup();

  // The backend checks the name again; its 422 message goes under the field.
  const fieldError = create.error instanceof ApiError ? create.error.fields?.name : undefined;
  const formError = create.error && !fieldError ? messageOf(create.error) : null;

  const submit = () => {
    const found = checkGroupName(name);
    setNameError(found);
    if (found) return;
    create.mutate(
      { name, emoji },
      // replace, so "back" from the new group goes home and not to this form.
      { onSuccess: (group) => router.replace({ pathname: "/groups/[id]", params: { id: group.id } }) },
    );
  };

  return (
    <View style={styles.form}>
      <FormAlert message={formError} />
      <TextField
        label="Name"
        placeholder="Flat 4B, Berlin trip, …"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setNameError(undefined);
          create.reset();
        }}
        error={nameError ?? fieldError}
        autoFocus
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <View style={styles.emojiBlock}>
        <AppText variant="label">Emoji</AppText>
        <View style={styles.emojiGrid} accessibilityRole="radiogroup">
          {GROUP_EMOJI.map((choice) => {
            const selected = choice === emoji;
            return (
              <Pressable
                key={choice}
                onPress={() => setEmoji(choice)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={choice}
                style={[styles.emoji, selected && styles.emojiSelected]}
              >
                <AppText style={styles.emojiText}>{choice}</AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Button label="Create group" onPress={submit} loading={create.isPending} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.xl },
  emojiBlock: { gap: space.sm },
  emojiGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  emoji: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  emojiSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  emojiText: { fontSize: 24, lineHeight: 30 },
});

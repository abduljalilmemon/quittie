import { useState } from "react";
import { Pressable, Share, StyleSheet } from "react-native";

import { AppText } from "@/components/AppText";
import { messageOf } from "@/lib/errors";
import { colors, MIN_TOUCH, radius, space } from "@/theme";

import { createInvite } from "../api";
import { shareMessage } from "../links";

/**
 * "Invite" in the group's header: makes a new link and opens the share sheet.
 * Errors show as a short alert in the group screen through `onError`.
 */
export function InviteButton({ groupId, groupName, onError }: {
  groupId: string;
  groupName: string;
  onError: (message: string | null) => void;
}) {
  const [pending, setPending] = useState(false);

  const press = async () => {
    onError(null);
    setPending(true);
    try {
      const { url } = await createInvite(groupId);
      await Share.share({ message: shareMessage(groupName, url) });
    } catch (error) {
      onError(messageOf(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <Pressable
      onPress={() => void press()}
      disabled={pending}
      accessibilityRole="button"
      accessibilityLabel={`Invite people to ${groupName}`}
      accessibilityState={{ busy: pending }}
      style={({ pressed }) => [styles.button, (pressed || pending) && styles.pressed]}
    >
      <AppText variant="label" color="primaryPressed">
        {pending ? "Inviting…" : "+ Invite"}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH,
    justifyContent: "center",
    paddingHorizontal: space.md + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  pressed: { opacity: 0.7 },
});

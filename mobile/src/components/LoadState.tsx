import { ActivityIndicator, StyleSheet } from "react-native";

import { messageOf } from "@/lib/errors";
import { useIsSlow } from "@/lib/useIsSlow";
import { colors, space } from "@/theme";

import { AppText } from "./AppText";
import { Button } from "./Button";
import { Card } from "./Card";
import { FormAlert } from "./FormAlert";

type Props = {
  pending: boolean;
  error: unknown;
  /** Leave out when trying again can't help (e.g. a link that doesn't exist). */
  onRetry?: () => void;
};

/**
 * What a screen shows while its data loads, or when loading failed. Shows nothing once there is
 * data. After a few seconds it explains the wait: the free backend takes up to a minute to wake up.
 */
export function LoadState({ pending, error, onRetry }: Props) {
  const slow = useIsSlow(pending);
  if (pending) {
    return (
      <Card style={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
        {slow ? (
          <AppText color="muted" style={styles.text}>
            Waking up the server. The first visit after a quiet while takes up to a minute.
          </AppText>
        ) : null}
      </Card>
    );
  }
  if (error) {
    return (
      <Card style={styles.stack}>
        <FormAlert message={messageOf(error)} />
        {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
      </Card>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", gap: space.md },
  text: { textAlign: "center" },
  stack: { gap: space.md },
});

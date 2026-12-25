import { Link, type Href } from "expo-router";
import { StyleSheet } from "react-native";

import { colors, fonts, MIN_TOUCH } from "@/theme";

/** A text link to another screen, in violet, with a touch area of at least 44 points. */
export function TextLink({ href, label }: { href: Href; label: string }) {
  return (
    <Link href={href} style={styles.link} accessibilityRole="link">
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: {
    color: colors.primary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    minHeight: MIN_TOUCH,
    paddingVertical: 12,
  },
});

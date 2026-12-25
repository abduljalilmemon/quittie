import { Text, type TextProps } from "react-native";

import { colors, textStyles, type ColorName, type TextVariant } from "@/theme";

type Props = TextProps & {
  variant?: TextVariant;
  color?: ColorName;
};

/** All text in the app goes through this, so fonts and sizes stay consistent. */
export function AppText({ variant = "body", color = "ink", style, ...rest }: Props) {
  return <Text style={[textStyles[variant], { color: colors[color] }, style]} {...rest} />;
}

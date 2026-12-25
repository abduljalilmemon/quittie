import { Stack } from "expo-router";

import { colors } from "@/theme";

/** Everything behind the login. The root layout only shows this group when logged in. */
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}

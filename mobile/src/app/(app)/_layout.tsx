import { Stack } from "expo-router";

import { colors, fonts } from "@/theme";

/** Everything behind the login. The root layout only shows this group when logged in. */
export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: "Profile" }} />
      <Stack.Screen name="groups/new" options={{ title: "New group", presentation: "modal" }} />
      <Stack.Screen name="groups/[id]" options={{ title: "" }} />
      <Stack.Screen name="join-group" options={{ title: "Join a group", presentation: "modal" }} />
    </Stack>
  );
}

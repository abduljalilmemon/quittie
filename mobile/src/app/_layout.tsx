import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import { ApiError } from "@/api/client";
import { SessionProvider, useSession } from "@/features/auth/SessionProvider";
import { ConfigMissing } from "@/features/setup/ConfigMissing";
import { config, configProblems } from "@/lib/config";
import { colors } from "@/theme";

// Keep the splash screen up until the fonts and the saved login are in.
SplashScreen.preventAutoHideAsync();

const problems = configProblems(config);

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Retry once, but never a refused login or bad input: that won't fix itself.
        retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

export default function RootLayout() {
  // The keys are the font names used in src/theme/typography.ts.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  const fontsReady = fontsLoaded || fontError !== null; // a failed font falls back to the system font
  const [queryClient] = useState(makeQueryClient);

  if (!fontsReady) return null;

  if (problems.length > 0) {
    return (
      <>
        <SplashHider />
        <ConfigMissing problems={problems} />
      </>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { ready, session } = useSession();
  if (!ready) return null;

  const loggedIn = session !== null;
  return (
    <>
      <SplashHider />
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={loggedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!loggedIn}>
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="check-email" />
        </Stack.Protected>
        {/* Email links open these, logged in or not. */}
        <Stack.Screen name="auth/confirm" />
        <Stack.Screen name="reset-password" />
        {/* Invite links: the join screen shows the group logged out too. */}
        <Stack.Screen name="join/[token]" />
      </Stack>
    </>
  );
}

function SplashHider() {
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return null;
}

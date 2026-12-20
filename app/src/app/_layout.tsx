import { Slot } from 'expo-router';

// Root layout. <Slot /> renders the current screen with no navigator UI;
// the app owner picks the navigation (stack, tabs, ...) later.
export default function RootLayout() {
  return <Slot />;
}

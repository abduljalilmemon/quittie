import { useLocalSearchParams } from "expo-router";

import { JoinScreen } from "@/features/invites/components/JoinScreen";

export default function Join() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <JoinScreen token={token} />;
}

import { Stack } from "expo-router";
import { BackButton } from "@/components/ui/BackButton";

/** Community sections (plan v3 Phase 1). Every screen checks its flag. */
export default function CommunityLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Community" }} />
      <Stack.Screen
        name="post"
        options={{ title: "Sell or post", headerLeft: () => <BackButton /> }}
      />
      <Stack.Screen name="notices/index" options={{ title: "Events & Notices" }} />
      <Stack.Screen name="notices/[id]" options={{ title: "Notice" }} />
      <Stack.Screen name="notices/profile/[id]" options={{ title: "Profile" }} />
      <Stack.Screen name="lost-found/index" options={{ title: "Lost & Found" }} />
      <Stack.Screen name="lost-found/[id]" options={{ title: "Lost & Found" }} />
      <Stack.Screen name="post-notice" options={{ title: "Post a notice" }} />
      <Stack.Screen name="post-lost-found" options={{ title: "Lost or found" }} />
      <Stack.Screen name="profile" options={{ title: "My community" }} />
    </Stack>
  );
}

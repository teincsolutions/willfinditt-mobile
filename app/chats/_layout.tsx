import { Stack } from "expo-router";

export default function ChatsLayout() {
  return (
    <Stack>
      <Stack.Screen name="[chatId]" />
      <Stack.Screen name="dating/[conversationId]" options={{ headerShown: false }} />
    </Stack>
  );
}

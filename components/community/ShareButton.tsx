import { Pressable, Share, StyleSheet, Text } from "react-native";
import { useTheme } from "@/hooks/useTheme";

// Same website address the ad share uses (hooks/useAds.ts).
const frontendUrl =
  process.env.EXPO_PUBLIC_FRONTEND_URL || "https://willfinditt.com";

/**
 * Share a notice or lost & found post through the phone's share menu
 * (WhatsApp, Facebook, SMS…). Same approach and message shape as ad sharing.
 */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() =>
        Share.share({ message: `${title}\n\nView it here: ${frontendUrl}${path}` })
      }
      style={[styles.button, { borderColor: colors.border }]}
    >
      <Text style={[styles.text, { color: colors.text }]}>Share</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    marginBottom: 10,
  },
  text: { fontWeight: "700", fontSize: 15 },
});

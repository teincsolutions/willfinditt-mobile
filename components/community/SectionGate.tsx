import { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "@/hooks/useTheme";
import { useSection } from "@/hooks/useCommunity";
import type { SectionKey } from "@/types/community";

/**
 * Renders a community screen according to its section state (plan v3,
 * section 13): OFF -> not available, SHUTDOWN -> maintenance message,
 * READ_ONLY -> banner and `readOnly` for disabling post/edit controls.
 * If the flags cannot be loaded it offers a retry (not "not available").
 */
export function SectionGate({
  section,
  children,
  showWhileLoading = false,
}: {
  section: SectionKey;
  children: (ctx: { readOnly: boolean }) => ReactNode;
  /**
   * Render the screen while the flag request is still pending. The API still
   * enforces the flag, so this only avoids a dead-end spinner when the flag
   * endpoint is slow (for example the Dating rollout on a weak connection).
   */
  showWhileLoading?: boolean;
}) {
  const { colors } = useTheme();
  const { isLoading, isError, refetch, state, bannerMessage } =
    useSection(section);

  if (isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          Could not load this page
        </Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Please check your connection and try again.
        </Text>
        <Text
          style={[styles.link, { color: colors.primary }]}
          onPress={() => refetch()}
        >
          Try again
        </Text>
      </View>
    );
  }

  if (isLoading) {
    if (showWhileLoading) {
      return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          {children({ readOnly: false })}
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (state === "OFF" || state === "SHUTDOWN") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {state === "OFF" ? "Not available" : "Back soon"}
        </Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          {state === "OFF"
            ? "This section isn't available yet."
            : bannerMessage || "This section is closed for maintenance."}
        </Text>
        <Text
          style={[styles.link, { color: colors.primary }]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        >
          Go back
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {state === "READ_ONLY" && (
        <View style={[styles.banner, { backgroundColor: colors.warningLight }]}>
          <Text style={{ color: colors.text, textAlign: "center" }}>
            {bannerMessage || "Posting is paused at the moment."}
          </Text>
        </View>
      )}
      {children({ readOnly: state === "READ_ONLY" })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 8 },
  text: { fontSize: 15, textAlign: "center", marginBottom: 16 },
  link: { fontSize: 15, fontWeight: "700" },
  banner: { paddingVertical: 8, paddingHorizontal: 16 },
});

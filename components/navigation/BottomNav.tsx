import { MaterialCommunityIcons } from "@expo/vector-icons";
import { DrawerActions } from "@react-navigation/native";
import { router, useNavigation, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { useChatStats } from "@/hooks/useChats";
import { useSections } from "@/hooks/useCommunity";

type TabKey = "home" | "community" | "dating" | "messages" | "menu";

const ICONS: Record<TabKey, { active: string; inactive: string; label: string }> = {
  home: { active: "home", inactive: "home-outline", label: "Home" },
  community: {
    active: "account-group",
    inactive: "account-group-outline",
    label: "Community",
  },
  dating: { active: "heart", inactive: "heart-outline", label: "Dating" },
  messages: {
    active: "message-text",
    inactive: "message-text-outline",
    label: "Messages",
  },
  menu: { active: "menu", inactive: "menu", label: "Menu" },
};

/**
 * The app's primary destinations plus the drawer menu in the last slot.
 * Messages moved out of the drawer; the drawer still holds Favorites,
 * Notifications, Business, Settings and Support. Hidden on auth, detail and
 * form screens so those keep a back button and full height.
 */
export function BottomNav() {
  const pathname = usePathname();
  const navigation = useNavigation();
  const { colors, spacing } = useTheme();
  const { isAuthenticated } = useAuth();
  const insets = useSafeAreaInsets();
  const { data: chatStats } = useChatStats(isAuthenticated);
  const { data: sections } = useSections();
  const datingState = sections?.find(
    (section) => section.key === "dating"
  )?.state;
  // Once flags load, only ON / READ_ONLY expose the tab. While the flag
  // request is still pending (or could not be fetched) keep the tab visible
  // so a server-side Dating rollout is never silently unreachable. The
  // Dating screen's SectionGate still blocks content when the flag is OFF.
  const showDating =
    sections === undefined ||
    datingState === "ON" ||
    datingState === "READ_ONLY";

  const path = pathname.replace(/^\/\(drawers\)/, "").replace(/\/$/, "") || "/";
  const active: TabKey | null =
    path === "/"
      ? "home"
      : path === "/community" || path === "/community-profile"
        ? "community"
        : path === "/dating"
          ? "dating"
          : path === "/messages"
            ? "messages"
            : null;

  if (!active) return null;

  const items: {
    key: TabKey;
    onPress: () => void;
    count?: number;
  }[] = [
    { key: "home", onPress: () => router.navigate("/") },
    { key: "community", onPress: () => router.navigate("/community") },
    ...(showDating
      ? [
          {
            key: "dating" as const,
            onPress: () => router.navigate("/dating"),
          },
        ]
      : []),
    {
      key: "messages",
      onPress: () => router.navigate("/messages"),
      count: chatStats?.unreadMessages ?? 0,
    },
    {
      key: "menu",
      onPress: () => navigation.dispatch(DrawerActions.openDrawer()),
    },
  ];

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: spacing.sm,
        },
      ]}
    >
      {items.map((item) => {
        const selected = active === item.key;
        const meta = ICONS[item.key];
        return (
          <Pressable
            key={item.key}
            accessibilityRole={item.key === "menu" ? "button" : "tab"}
            accessibilityLabel={meta.label}
            accessibilityState={item.key === "menu" ? undefined : { selected }}
            onPress={item.onPress}
            hitSlop={6}
            style={({ pressed }) => [
              styles.item,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <View>
              <MaterialCommunityIcons
                name={(selected ? meta.active : meta.inactive) as never}
                size={24}
                color={selected ? colors.primary : colors.textGray}
              />
              {item.count ? (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.error, borderColor: colors.background },
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {item.count > 9 ? "9+" : item.count}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[
                styles.label,
                { color: selected ? colors.primary : colors.textGray },
              ]}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 2,
    minHeight: 48,
  },
  label: { fontSize: 11, fontWeight: "600" },
  badge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
});

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { DrawerActions } from "@react-navigation/native";
import { Image } from "expo-image";
import { useNavigation } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";

type Props = {
  avatarUrl?: string | null;
  initials: string;
  onAvatarPress: () => void;
  onSearchPress: () => void;
  onBellPress: () => void;
  unreadCount?: number;
};

/**
 * The community home header. Keeps the drawer one tap away while matching the
 * reference layout: profile, title, search and notifications.
 */
export function CommunityHeader({
  avatarUrl,
  initials,
  onAvatarPress,
  onSearchPress,
  onBellPress,
  unreadCount = 0,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.backgroundPrimary,
          paddingTop: insets.top + 8,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={8}
        onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
        style={styles.menu}
      >
        <MaterialCommunityIcons name="menu" size={24} color={colors.text} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open community profile"
        onPress={onAvatarPress}
        style={[styles.avatar, { borderColor: colors.primary }]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Text style={[styles.avatarText, { color: colors.primary }]}>{initials}</Text>
        )}
      </Pressable>

      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        Community
      </Text>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search community"
          hitSlop={6}
          onPress={onSearchPress}
          style={[styles.circle, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <MaterialCommunityIcons name="magnify" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          hitSlop={6}
          onPress={onBellPress}
          style={[styles.circle, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <MaterialCommunityIcons name="bell-outline" size={21} color={colors.text} />
          {unreadCount > 0 ? (
            <View style={[styles.dot, { backgroundColor: colors.primary, borderColor: colors.background }]} />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  menu: { width: 30, height: 40, alignItems: "center", justifyContent: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
  },
  avatarText: { fontSize: 16, fontWeight: "800" },
  title: { flex: 1, fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  actions: { flexDirection: "row", gap: 8 },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});

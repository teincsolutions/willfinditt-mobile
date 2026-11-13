import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";

export type SearchSuggestion = {
  label: string;
  onPress: () => void;
};

type Props = {
  avatarUrl?: string | null;
  initials: string;
  showAvatar?: boolean;
  onAvatarPress: () => void;
  onSearchPress: () => void;
  onBellPress: () => void;
  unreadCount?: number;
  searchOpen: boolean;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchClose: () => void;
  searchPlaceholder?: string;
  suggestions?: SearchSuggestion[];
};

/**
 * The community home header: profile (signed in only), title, search and
 * notifications. Drawer access lives in the bottom bar. Tapping search morphs
 * the whole header into the search field and its server-backed suggestions.
 */
export function CommunityHeader({
  avatarUrl,
  initials,
  showAvatar = true,
  onAvatarPress,
  onSearchPress,
  onBellPress,
  unreadCount = 0,
  searchOpen,
  searchQuery,
  onSearchQueryChange,
  onSearchClose,
  searchPlaceholder = "Search community…",
  suggestions = [],
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const closeSearch = () => {
    Keyboard.dismiss();
    onSearchClose();
  };

  if (searchOpen) {
    return (
      <View
        style={[
          styles.searchHeader,
          {
            backgroundColor: colors.backgroundPrimary,
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <View style={styles.searchRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close search"
            hitSlop={8}
            onPress={closeSearch}
            style={styles.searchBack}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>

          <View
            style={[
              styles.searchField,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons name="magnify" size={21} color={colors.textGray} />
            <TextInput
              autoFocus
              value={searchQuery}
              onChangeText={onSearchQueryChange}
              placeholder={searchPlaceholder}
              placeholderTextColor={colors.textLightGray}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searchQuery ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
                onPress={() => onSearchQueryChange("")}
              >
                <MaterialCommunityIcons name="close-circle" size={19} color={colors.textLightGray} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {suggestions.length > 0 ? (
          <View
            style={[
              styles.suggestions,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                shadowColor: colors.text,
              },
            ]}
          >
            <Text style={[styles.suggestionsTitle, { color: colors.textGray }]}>
              Suggestions
            </Text>
            {suggestions.map((suggestion, index) => (
              <Pressable
                key={`${suggestion.label}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`Search for ${suggestion.label}`}
                onPress={() => {
                  Keyboard.dismiss();
                  suggestion.onPress();
                }}
                style={styles.suggestionRow}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={18}
                  color={colors.textGray}
                />
                <Text
                  style={[styles.suggestionText, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {suggestion.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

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
      {showAvatar ? (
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
      ) : null}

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
  searchHeader: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  searchBack: {
    width: 40,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  searchField: {
    flex: 1,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 0 },
  suggestions: {
    marginHorizontal: 2,
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 6,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
    overflow: "hidden",
  },
  suggestionsTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    paddingHorizontal: 14,
    paddingTop: 5,
    paddingBottom: 4,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  suggestionText: { flex: 1, fontSize: 15, fontWeight: "500" },
});

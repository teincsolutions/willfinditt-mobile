import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { formatDistanceToNow } from "date-fns";
import {
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useState } from "react";
import { toast } from "sonner-native";
import { useTheme } from "@/hooks/useTheme";
import type { EventPost, LostFoundPost } from "@/types/community";
import { mmkvStorage } from "@/utils/mmkvStorage";

const frontendUrl =
  process.env.EXPO_PUBLIC_FRONTEND_URL || "https://willfinditt.com";

/** Readable type name (admin-managed list), falling back to the key. */
export const noticeTypeLabel = (post: EventPost) =>
  post.eventTypeLabel ?? post.eventType;

export function noticeCover(post: EventPost): string | undefined {
  const by = (role: string) =>
    post.images.find((i) => i.role === role)?.url ?? undefined;
  return by("DECEASED_PHOTO") ?? by("POSTER") ?? by("GALLERY");
}

export const ago = (iso: string) =>
  formatDistanceToNow(new Date(iso), { addSuffix: true });

function sharePost(title: string, path: string) {
  void Share.share({
    message: `${title}\n\nView it here: ${frontendUrl}${path}`,
  });
}

function useCardSave(key: string) {
  const [saved, setSaved] = useState(
    () => mmkvStorage.getBoolean(key) ?? false,
  );
  const toggle = () => {
    const next = !saved;
    setSaved(next);
    mmkvStorage.setBoolean(key, next);
    toast.success(next ? "Saved to your list" : "Removed from saved");
  };
  return { saved, toggle };
}

function showCardMenu(
  title: string,
  path: string,
  saved: boolean,
  onToggleSave: () => void,
) {
  Alert.alert(title, "Choose an action", [
    { text: "Share", onPress: () => sharePost(title, path) },
    {
      text: saved ? "Remove from saved" : "Save",
      onPress: onToggleSave,
    },
    { text: "Cancel", style: "cancel" },
  ]);
}

export function NoticeCard({ post }: { post: EventPost }) {
  const { colors } = useTheme();
  const cover = noticeCover(post);
  const { saved, toggle } = useCardSave(`community:notice:save:${post.id}`);

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/community/notices/[id]", params: { id: post.id } })
      }
      style={[
        styles.card,
        {
          borderColor: colors.border,
          backgroundColor: colors.background,
          shadowColor: colors.text,
        },
      ]}
    >
      <View style={[styles.thumb, { backgroundColor: colors.primaryLight }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <MaterialCommunityIcons
            name="bullhorn-outline"
            size={30}
            color={colors.primary}
          />
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={[styles.badge, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.badgeText, { color: colors.primary }]}>
              {noticeTypeLabel(post)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notice actions"
            hitSlop={10}
            onPress={(event) => {
              event.stopPropagation();
              showCardMenu(post.title, `/notices/${post.id}`, saved, toggle);
            }}
          >
            <MaterialCommunityIcons
              name="dots-horizontal"
              size={21}
              color={colors.textLightGray}
            />
          </Pressable>
        </View>

        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {post.title}
        </Text>

        <View style={styles.metaRow}>
          <MaterialCommunityIcons
            name="account-outline"
            size={15}
            color={colors.textGray}
          />
          <Text style={[styles.meta, { color: colors.textGray }]} numberOfLines={1}>
            {post.profile.displayName}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <MaterialCommunityIcons
            name="clock-outline"
            size={14}
            color={colors.textLightGray}
          />
          <Text style={[styles.time, { color: colors.textLightGray }]}>
            {ago(post.createdAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export function KindBadge({ kind }: { kind: LostFoundPost["kind"] }) {
  const { colors } = useTheme();
  const lost = kind === "LOST";
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: lost ? colors.errorLight : colors.successLight },
      ]}
    >
      <Text style={[styles.badgeText, { color: lost ? colors.error : colors.success }]}>
        {lost ? "Lost" : "Found"}
      </Text>
    </View>
  );
}

export function LostFoundCard({ post }: { post: LostFoundPost }) {
  const { colors } = useTheme();
  const cover = post.images.find((image) => image.url)?.url ?? undefined;
  const { saved, toggle } = useCardSave(`community:lost-found:save:${post.id}`);

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/community/lost-found/[id]", params: { id: post.id } })
      }
      style={[
        styles.card,
        {
          borderColor: colors.border,
          backgroundColor: colors.background,
          shadowColor: colors.text,
        },
      ]}
    >
      <View style={[styles.thumb, { backgroundColor: colors.backgroundGray }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <MaterialCommunityIcons
            name="magnify"
            size={30}
            color={colors.textLightGray}
          />
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={styles.badgeRow}>
            <KindBadge kind={post.kind} />
            {post.categoryLabel ? (
              <Text style={[styles.category, { color: colors.textGray }]} numberOfLines={1}>
                {post.categoryLabel}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lost and found actions"
            hitSlop={10}
            onPress={(event) => {
              event.stopPropagation();
              showCardMenu(post.title, `/lost-found/${post.id}`, saved, toggle);
            }}
          >
            <MaterialCommunityIcons
              name="dots-horizontal"
              size={21}
              color={colors.textLightGray}
            />
          </Pressable>
        </View>

        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {post.title}
        </Text>

        <View style={styles.metaRow}>
          <MaterialCommunityIcons
            name="map-marker-outline"
            size={15}
            color={colors.textGray}
          />
          <Text style={[styles.meta, { color: colors.textGray }]} numberOfLines={1}>
            {[post.place, post.city?.name].filter(Boolean).join(", ") || "Location not set"}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <MaterialCommunityIcons
            name="account-outline"
            size={15}
            color={colors.textLightGray}
          />
          <Text style={[styles.time, { color: colors.textLightGray }]} numberOfLines={1}>
            {post.posterName} · {ago(post.createdAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 13,
    padding: 10,
    borderWidth: 1,
    borderRadius: 20,
    marginBottom: 14,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  thumb: {
    width: 112,
    height: 138,
    borderRadius: 15,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, minWidth: 0, paddingVertical: 2 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 7,
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 7, flex: 1 },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  category: { fontSize: 12, flexShrink: 1 },
  title: { fontSize: 18, fontWeight: "800", lineHeight: 23, marginBottom: 9 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  meta: { fontSize: 13, flex: 1 },
  time: { fontSize: 12 },
});

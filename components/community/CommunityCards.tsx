import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { format, formatDistanceToNow } from "date-fns";
import { useTheme } from "@/hooks/useTheme";
import type { EventPost, LostFoundPost } from "@/types/community";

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

export function NoticeCard({ post }: { post: EventPost }) {
  const { colors } = useTheme();
  const cover = noticeCover(post);
  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/community/notices/[id]", params: { id: post.id } })
      }
      style={[styles.card, { borderColor: colors.border, backgroundColor: colors.background }]}
    >
      <View style={[styles.thumb, { backgroundColor: colors.backgroundGray, height: 110 }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Text style={[styles.thumbText, { color: colors.textGray }]}>
            {noticeTypeLabel(post)}
          </Text>
        )}
      </View>
      <View style={styles.body}>
        <Text style={[styles.kicker, { color: colors.primary }]}>
          {noticeTypeLabel(post)}
        </Text>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {post.title}
        </Text>
        {post.eventAt && (
          <Text style={{ color: colors.text, fontSize: 13 }}>
            {format(new Date(post.eventAt), "EEE d MMM yyyy, h:mm a")}
          </Text>
        )}
        <Text style={{ color: colors.textGray, fontSize: 13 }} numberOfLines={1}>
          {[post.venue, post.city?.name].filter(Boolean).join(", ")}
        </Text>
        <Text style={{ color: colors.textLightGray, fontSize: 12, marginTop: 2 }}>
          {post.profile.displayName} · {ago(post.createdAt)}
        </Text>
      </View>
    </Pressable>
  );
}

export function KindBadge({ kind }: { kind: LostFoundPost["kind"] }) {
  const { colors } = useTheme();
  const lost = kind === "LOST";
  return (
    <Text
      style={[
        styles.badge,
        {
          backgroundColor: lost ? colors.errorLight : colors.successLight,
          color: lost ? colors.error : colors.success,
        },
      ]}
    >
      {lost ? "Lost" : "Found"}
    </Text>
  );
}

export function LostFoundCard({ post }: { post: LostFoundPost }) {
  const { colors } = useTheme();
  const cover = post.images[0]?.url ?? undefined;
  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/community/lost-found/[id]", params: { id: post.id } })
      }
      style={[styles.card, { borderColor: colors.border, backgroundColor: colors.background }]}
    >
      <View style={[styles.thumb, { backgroundColor: colors.backgroundGray, height: 92 }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Text style={[styles.thumbText, { color: colors.textGray }]}>No photo</Text>
        )}
      </View>
      <View style={styles.body}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <KindBadge kind={post.kind} />
          {post.categoryLabel ? (
            <Text style={{ color: colors.textGray, fontSize: 12, marginBottom: 4 }}>
              {post.categoryLabel}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {post.title}
        </Text>
        <Text style={{ color: colors.textGray, fontSize: 13 }} numberOfLines={1}>
          {[post.place, post.city?.name].filter(Boolean).join(", ")}
        </Text>
        <Text style={{ color: colors.textLightGray, fontSize: 12, marginTop: 2 }}>
          {post.posterName} · {ago(post.createdAt)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 12,
    padding: 10,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 12,
  },
  thumb: {
    width: 88,
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbText: { fontSize: 12 },
  body: { flex: 1, minWidth: 0 },
  kicker: { fontSize: 12, fontWeight: "700", marginBottom: 2 },
  title: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  badge: {
    alignSelf: "flex-start",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
    marginBottom: 4,
  },
});

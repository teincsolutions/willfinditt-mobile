import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionGate } from "@/components/community/SectionGate";
import { OwnerPostActions } from "@/components/community/OwnerPostActions";
import { ExtraDetailsList } from "@/components/community/ExtraFields";
import { PostPhotos, type PostPhoto } from "@/components/community/PostPhotos";
import { ago, noticeTypeLabel } from "@/components/community/CommunityCards";
import { ChatButton } from "@/components/community/ContactButtons";
import { useAuth } from "@/hooks/useAuth";
import { COMMUNITY_POST_STALE_MS, isPostGone } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { noticesService } from "@/services/communityService";
import { mmkvStorage } from "@/utils/mmkvStorage";

const frontendUrl =
  process.env.EXPO_PUBLIC_FRONTEND_URL || "https://willfinditt.com";

function NoticeDetail({ readOnly }: { readOnly: boolean }) {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = String(rawId ?? "");
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const insets = useSafeAreaInsets();

  const query = useQuery({
    // Unlisted notices need a signed-in user, so auth is part of the key.
    queryKey: ["community", "notice", id, isAuthenticated],
    queryFn: () => noticesService.get(id),
    retry: false,
    staleTime: COMMUNITY_POST_STALE_MS,
  });
  // A failed refetch keeps the old data, so a notice that was suspended,
  // rejected or deleted would otherwise stay on screen.
  const gone = isPostGone(query.error);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (gone) {
      void queryClient.invalidateQueries({ queryKey: ["community", "notices"] });
    }
  }, [gone, queryClient]);

  const likeKey = `community:notice:like:${id}`;
  const saveKey = `community:notice:save:${id}`;
  const [liked, setLiked] = useState(() => mmkvStorage.getBoolean(likeKey) ?? false);
  const [saved, setSaved] = useState(() => mmkvStorage.getBoolean(saveKey) ?? false);

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/community");

  const share = (title: string) => {
    void Share.share({
      message: `${title}\n\nView it here: ${frontendUrl}/notices/${id}`,
    });
  };

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    mmkvStorage.setBoolean(likeKey, next);
  };

  const toggleSave = () => {
    const next = !saved;
    setSaved(next);
    mmkvStorage.setBoolean(saveKey, next);
  };

  if (query.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const post = gone ? undefined : query.data;
  if (!post) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <Pressable onPress={goBack} style={styles.headerButton}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Notice</Text>
          <View style={styles.headerButton} />
        </View>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>
          Notice not found
        </Text>
        <Text style={{ color: colors.textGray, textAlign: "center", marginTop: 8 }}>
          It may have ended or been removed
          {isAuthenticated ? "." : ", or you may need to log in."}
        </Text>
      </View>
    );
  }

  const deceased = post.images.find((image) => image.role === "DECEASED_PHOTO");
  const roleLabel: Record<string, string> = {
    DECEASED_PHOTO: "In loving memory",
    POSTER: deceased ? "Poster / obituary" : "Poster",
  };
  // The deceased's photo, then the poster, then the rest.
  const photos: PostPhoto[] = ["DECEASED_PHOTO", "POSTER", "GALLERY"]
    .flatMap((role) => post.images.filter((image) => image.role === role && image.url))
    .map((image) => ({
      url: image.url as string,
      label: roleLabel[image.role],
      main: image.role !== "GALLERY",
    }));
  const hasDetails = Boolean(post.eventAt || post.venue || post.city);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable onPress={goBack} style={styles.headerButton} hitSlop={8}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Notice</Text>
        <View style={styles.headerActions}>
          <Pressable onPress={toggleSave} style={styles.headerButton} hitSlop={8}>
            <MaterialCommunityIcons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={23}
              color={saved ? colors.primary : colors.text}
            />
          </Pressable>
          <Pressable onPress={() => share(post.title)} style={styles.headerButton} hitSlop={8}>
            <MaterialCommunityIcons name="dots-horizontal" size={24} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.categoryPill, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="pencil" size={14} color={colors.primary} />
          <Text style={[styles.categoryText, { color: colors.primary }]}>
            {noticeTypeLabel(post)}
          </Text>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{post.title}</Text>

        <View style={styles.authorRow}>
          <View style={[styles.authorAvatar, { backgroundColor: colors.backgroundGray }]}>
            <MaterialCommunityIcons name="account" size={17} color={colors.textGray} />
          </View>
          <Text style={[styles.authorName, { color: colors.text }]} numberOfLines={1}>
            {post.profile.displayName}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <MaterialCommunityIcons
            name="clock-outline"
            size={15}
            color={colors.textGray}
          />
          <Text style={[styles.authorTime, { color: colors.textGray }]}>
            {ago(post.createdAt)}
          </Text>
        </View>

        <OwnerPostActions kind="notice" id={post.id} readOnly={readOnly} />

        <PostPhotos photos={photos} part="top" />

        {deceased ? (
          <View style={[styles.memoryChip, { backgroundColor: colors.backgroundGray }]}>
            <MaterialCommunityIcons name="candle" size={18} color={colors.textGray} />
            <Text style={[styles.memoryText, { color: colors.textGray }]}>
              In loving memory
            </Text>
          </View>
        ) : null}

        <Text style={[styles.body, { color: colors.text }]}>{post.body}</Text>

        {hasDetails ? (
          <View style={[styles.infoCard, { backgroundColor: colors.backgroundGray }]}>
            {post.eventAt ? (
              <View style={styles.infoRow}>
                <MaterialCommunityIcons
                  name="calendar-blank-outline"
                  size={19}
                  color={colors.primary}
                />
                <Text style={[styles.infoText, { color: colors.text }]}>
                  {format(new Date(post.eventAt), "EEEE d MMMM yyyy, h:mm a")}
                </Text>
              </View>
            ) : null}
            {post.venue || post.city ? (
              <View style={styles.infoRow}>
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={19}
                  color={colors.primary}
                />
                <Text style={[styles.infoText, { color: colors.text }]}>
                  {[post.venue, post.city?.name].filter(Boolean).join(", ")}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <ExtraDetailsList details={post.extraDetails} />

        <PostPhotos photos={photos} part="more" />

        <Pressable
          onPress={() =>
            router.push({
              pathname: "/community/notices/profile/[id]",
              params: { id: post.profile.id },
            })
          }
          style={[styles.authorCard, { borderColor: colors.border }]}
        >
          <View style={[styles.authorAvatar, { backgroundColor: colors.primaryLight }]}>
            <MaterialCommunityIcons name="account" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.postedBy, { color: colors.textGray }]}>Posted by</Text>
            <Text style={[styles.postedName, { color: colors.text }]} numberOfLines={1}>
              {post.profile.displayName}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textGray} />
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            onPress={toggleLike}
            style={[
              styles.actionButton,
              {
                borderColor: liked ? colors.primary : colors.border,
                backgroundColor: liked ? colors.primaryLight : colors.background,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={liked ? "thumb-up" : "thumb-up-outline"}
              size={20}
              color={liked ? colors.primary : colors.text}
            />
            <Text
              style={[
                styles.actionText,
                { color: liked ? colors.primary : colors.text },
              ]}
            >
              Like
            </Text>
          </Pressable>
          <Pressable
            onPress={() => share(post.title)}
            style={[styles.actionButton, { borderColor: colors.border }]}
          >
            <MaterialCommunityIcons name="share-outline" size={20} color={colors.text} />
            <Text style={[styles.actionText, { color: colors.text }]}>Share</Text>
          </Pressable>
          <Pressable
            onPress={toggleSave}
            style={[
              styles.actionButton,
              {
                borderColor: saved ? colors.primary : colors.border,
                backgroundColor: saved ? colors.primaryLight : colors.background,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={19}
              color={saved ? colors.primary : colors.text}
            />
            <Text
              style={[
                styles.actionText,
                { color: saved ? colors.primary : colors.text },
              ]}
            >
              Save
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.footerNote, { color: colors.textLightGray }]}>
          Posted {format(new Date(post.createdAt), "d MMM yyyy")}
          {post.visibility === "UNLISTED" ? " · Only people with the link" : ""}
        </Text>
      </ScrollView>

      <View
        style={[
          styles.chatFooter,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.background,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <ChatButton
          startChat={() => noticesService.chat(post.id)}
          disabled={readOnly}
          label={readOnly ? "Messaging paused" : "Message the family"}
          icon={
            <MaterialCommunityIcons
              name="message-text-outline"
              size={21}
              color="#fff"
            />
          }
          style={styles.chatButton}
        />
      </View>
    </View>
  );
}

export default function NoticeScreen() {
  return (
    <SectionGate section="event_notices">
      {({ readOnly }) => <NoticeDetail readOnly={readOnly} />}
    </SectionGate>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: { flexDirection: "row", alignItems: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 20, fontWeight: "800" },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
  categoryPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 14,
  },
  categoryText: { fontSize: 14, fontWeight: "700" },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.7, lineHeight: 36 },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 14,
    marginBottom: 18,
  },
  authorAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  authorName: { fontSize: 15, fontWeight: "600", flexShrink: 1 },
  divider: { width: 1, height: 17, marginHorizontal: 4 },
  authorTime: { fontSize: 13 },
  memoryChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  memoryText: { fontSize: 14, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 25, marginBottom: 18 },
  infoCard: { borderRadius: 18, padding: 15, gap: 11, marginBottom: 18 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoText: { flex: 1, fontSize: 14, lineHeight: 20 },
  authorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
    marginBottom: 18,
  },
  postedBy: { fontSize: 12 },
  postedName: { fontSize: 16, fontWeight: "700", marginTop: 1 },
  actions: { flexDirection: "row", gap: 8, marginBottom: 18 },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 13,
    height: 47,
  },
  actionText: { fontSize: 14, fontWeight: "700" },
  footerNote: { fontSize: 12, textAlign: "center", marginTop: 2 },
  chatFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  chatButton: { marginBottom: 0, borderRadius: 14, height: 54, paddingVertical: 0 },
});

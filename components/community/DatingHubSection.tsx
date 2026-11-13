import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { toast } from "sonner-native";
import {
  useDatingConversations,
  useDatingPosts,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, datingService } from "@/services/communityService";
import type {
  CityRef,
  DatingConversation,
  DatingLookingFor,
  DatingMyProfile,
  DatingPost,
} from "@/types/community";

type DatingTab = "discover" | "matches" | "likes";

const ago = (iso: string) =>
  formatDistanceToNow(new Date(iso), { addSuffix: true });

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "D";

function TabButton({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count?: number;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, active && { borderBottomColor: colors.primary }]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.tabLabel,
          { color: active ? colors.primary : colors.textGray },
        ]}
      >
        {label}
      </Text>
      {count && count > 0 ? (
        <View style={[styles.countBadge, { backgroundColor: colors.primary }]}>
          <Text style={styles.countText}>{count > 99 ? "99+" : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  title: string;
  text: string;
  action?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primaryLight }]}>
        <MaterialCommunityIcons name={icon} size={30} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyText, { color: colors.textGray }]}>{text}</Text>
      {action ? (
        <Pressable
          onPress={action.onPress}
          style={[styles.smallButton, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.smallButtonText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ProfileRow({
  photoUrl,
  name,
  meta,
  count,
  star,
  onPress,
}: {
  photoUrl?: string | null;
  name: string;
  meta: string;
  count?: number;
  star?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <View style={[styles.rowPhoto, { backgroundColor: colors.primaryLight }]}>
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : (
          <Text style={[styles.rowPhotoText, { color: colors.primary }]}>
            {initials(name)}
          </Text>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.rowMeta, { color: colors.textGray }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {typeof count === "number" && count > 0 ? (
        <View style={[styles.rowBadge, { backgroundColor: colors.primary }]}>
          <Text style={styles.rowBadgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      ) : null}
      {star ? (
        <MaterialCommunityIcons name="star" size={20} color={colors.warning} />
      ) : null}
      <MaterialCommunityIcons
        name="chevron-right"
        size={22}
        color={colors.textLightGray}
      />
    </Pressable>
  );
}

export function DatingHubSection({
  profile,
  city,
  showMe,
  canInteract,
  bottomPadding,
}: {
  profile: DatingMyProfile;
  city: CityRef | null;
  showMe: DatingLookingFor;
  canInteract: boolean;
  bottomPadding: number;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<DatingTab>("discover");
  const [index, setIndex] = useState(0);
  const [likedPosts, setLikedPosts] = useState<DatingPost[]>([]);
  const [superLiked, setSuperLiked] = useState<Set<string>>(new Set());
  const [showComposer, setShowComposer] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postBusy, setPostBusy] = useState(false);

  const targetGender = showMe === "ANYONE" ? undefined : showMe;
  const postsQuery = useDatingPosts(
    { gender: targetGender, city: city?.id },
    true
  );
  const conversationsQuery = useDatingConversations(canInteract);
  const conversations = conversationsQuery.data ?? [];

  const posts = (
    postsQuery.data?.pages.flatMap((page) => page.items) ?? []
  ).filter((post) => {
    if (post.profile.id === profile.id) return false;
    if (showMe !== "ANYONE" && post.profile.gender !== showMe) return false;
    return (
      post.profile.lookingFor === "ANYONE" ||
      post.profile.lookingFor === profile.gender
    );
  });

  const current = posts[index] ?? null;
  const caughtUp = posts.length > 0 && index >= posts.length;

  useEffect(() => {
    setIndex(0);
  }, [city?.id, showMe]);

  const advance = () => setIndex((value) => Math.min(value + 1, posts.length));
  const rewind = () => setIndex((value) => Math.max(0, value - 1));

  const openChat = (conversationId: string) =>
    router.push({
      pathname: "/chats/dating/[conversationId]",
      params: { conversationId },
    });

  const startChat = async (post: DatingPost) => {
    try {
      const conversation = await datingService.startConversation(post.id);
      await queryClient.invalidateQueries({
        queryKey: ["community", "dating", "conversations"],
      });
      openChat(conversation.id);
    } catch (error) {
      Alert.alert("Could not start chat", apiErrorMessage(error, "Please try again."));
    }
  };

  const like = (post: DatingPost, superLike = false) => {
    setLikedPosts((previous) =>
      previous.some((item) => item.id === post.id)
        ? previous
        : [post, ...previous]
    );
    if (superLike) {
      setSuperLiked((previous) => new Set(previous).add(post.id));
    }
    advance();
  };

  const handleCreatePost = async () => {
    if (postTitle.trim().length < 3) {
      Alert.alert("Add a headline", "Your introduction needs a short headline.");
      return;
    }
    if (postBody.trim().length < 10) {
      Alert.alert("Add a little more", "Write at least 10 characters about yourself.");
      return;
    }
    setPostBusy(true);
    try {
      await datingService.createPost({
        title: postTitle.trim(),
        body: postBody.trim(),
      });
      setPostTitle("");
      setPostBody("");
      setShowComposer(false);
      await queryClient.invalidateQueries({
        queryKey: ["community", "dating", "posts"],
      });
      toast.success("Introduction shared");
    } catch (error) {
      Alert.alert(
        "Could not share introduction",
        apiErrorMessage(error, "Please check your introduction and try again.")
      );
    } finally {
      setPostBusy(false);
    }
  };

  const discover = (
    <View style={{ gap: 12 }}>
      {canInteract ? (
        <View style={styles.composerTriggerRow}>
          <Pressable
            onPress={() => setShowComposer((value) => !value)}
            style={[
              styles.shareButton,
              {
                backgroundColor: showComposer ? colors.primaryLight : colors.background,
                borderColor: showComposer ? colors.primary : colors.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={showComposer ? "close" : "plus"}
              size={17}
              color={colors.primary}
            />
            <Text style={[styles.shareButtonText, { color: colors.primary }]}>
              {showComposer ? "Cancel" : "Share intro"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {showComposer && canInteract ? (
        <View
          style={[
            styles.composer,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.composerTitle, { color: colors.text }]}>
            Share an introduction
          </Text>
          <TextInput
            value={postTitle}
            onChangeText={setPostTitle}
            placeholder="Headline"
            placeholderTextColor={colors.placeholder}
            maxLength={120}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            value={postBody}
            onChangeText={setPostBody}
            multiline
            textAlignVertical="top"
            placeholder="A short introduction…"
            placeholderTextColor={colors.placeholder}
            maxLength={500}
            style={[
              styles.input,
              styles.textArea,
              { color: colors.text, borderColor: colors.border },
            ]}
          />
          <Pressable
            disabled={postBusy}
            onPress={() => void handleCreatePost()}
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          >
            {postBusy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Share introduction</Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {postsQuery.isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : postsQuery.isError ? (
        <EmptyState
          icon="cloud-alert-outline"
          title="Could not load profiles"
          text="Check your connection and try again."
          action={{ label: "Try again", onPress: () => void postsQuery.refetch() }}
        />
      ) : caughtUp ? (
        <EmptyState
          icon="check-circle-outline"
          title="You're all caught up"
          text="You've seen everyone who matches your preferences for now."
          action={{ label: "Start over", onPress: () => setIndex(0) }}
        />
      ) : !current ? (
        <EmptyState
          icon="heart-outline"
          title="No profiles yet"
          text={
            city
              ? `No profiles in ${city.name} match your preferences yet.`
              : "No profiles match your preferences yet. Check back soon."
          }
        />
      ) : (
        <View
          style={[
            styles.bigCard,
            { backgroundColor: colors.backgroundGray, borderColor: colors.border },
          ]}
        >
          {current.profile.photoUrl ? (
            <Image
              source={{ uri: current.profile.photoUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.bigCardPlaceholder, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.bigCardInitials, { color: colors.primary }]}>
                {initials(current.profile.nickname)}
              </Text>
            </View>
          )}

          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.82)"]}
            style={styles.cardGradient}
          >
            <View style={styles.cardTopRow}>
              {current.profile.verified ? (
                <View style={styles.verifiedBadge}>
                  <MaterialCommunityIcons
                    name="check-decagram"
                    size={15}
                    color="#fff"
                  />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              ) : (
                <View />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profile actions"
                hitSlop={8}
                onPress={() =>
                  Alert.alert(
                    `${current.profile.nickname}, ${current.profile.age}`,
                    current.title,
                    canInteract
                      ? [
                          {
                            text: "Message",
                            onPress: () => void startChat(current),
                          },
                          { text: "Close", style: "cancel" },
                        ]
                      : [{ text: "Close", style: "cancel" }]
                  )
                }
              >
                <MaterialCommunityIcons
                  name="dots-horizontal"
                  size={24}
                  color="#fff"
                />
              </Pressable>
            </View>

            <View style={styles.cardInfo}>
              <Text style={styles.cardName}>
                {current.profile.nickname}, {current.profile.age}
              </Text>
              <View style={styles.cardMetaRow}>
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={17}
                  color="#fff"
                />
                <Text style={styles.cardMetaText}>
                  {current.city?.name || "City not set"}
                </Text>
              </View>
              <View style={styles.cardMetaRow}>
                <MaterialCommunityIcons
                  name="tag-outline"
                  size={16}
                  color="#fff"
                />
                <Text style={styles.cardMetaText} numberOfLines={1}>
                  {current.title}
                </Text>
              </View>
              <Text style={styles.cardAbout} numberOfLines={2}>
                {current.body}
              </Text>

              <View style={styles.cardActions}>
                <Pressable
                  disabled={index === 0}
                  onPress={rewind}
                  style={[
                    styles.actionButton,
                    { backgroundColor: "rgba(255,255,255,0.92)", opacity: index === 0 ? 0.4 : 1 },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="restore"
                    size={23}
                    color={colors.textGray}
                  />
                </Pressable>
                <Pressable
                  onPress={() => advance()}
                  style={[styles.actionButton, { backgroundColor: "#FFF3EB" }]}
                >
                  <MaterialCommunityIcons name="close" size={27} color={colors.primary} />
                </Pressable>
                <Pressable
                  onPress={() => like(current)}
                  style={[styles.actionButton, { backgroundColor: colors.primary }]}
                >
                  <MaterialCommunityIcons name="heart" size={25} color="#fff" />
                </Pressable>
                <Pressable
                  onPress={() => like(current, true)}
                  style={[styles.actionButton, { backgroundColor: "#FFF8DE" }]}
                >
                  <MaterialCommunityIcons
                    name="star"
                    size={24}
                    color={colors.warning}
                  />
                </Pressable>
              </View>
            </View>
          </LinearGradient>
        </View>
      )}
    </View>
  );

  const matches = (
    <View style={{ gap: 10 }}>
      {!canInteract ? (
        <EmptyState
          icon="lock-outline"
          title="Matches unlock after approval"
          text="Keep browsing while your profile is reviewed."
        />
      ) : conversationsQuery.isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="account-heart-outline"
          title="No matches yet"
          text="Start a conversation from Discover and your matches will appear here."
        />
      ) : (
        conversations.map((conversation: DatingConversation) => (
          <ProfileRow
            key={conversation.id}
            photoUrl={conversation.peerProfile?.photoUrl}
            name={conversation.peerProfile?.nickname ?? "Dating member"}
            meta={ago(conversation.updatedAt)}
            count={conversation.unreadCount}
            onPress={() => openChat(conversation.id)}
          />
        ))
      )}
    </View>
  );

  const likes = (
    <View style={{ gap: 10 }}>
      {likedPosts.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="No likes yet"
          text="Profiles you like from Discover will appear here."
        />
      ) : (
        likedPosts.map((post) => (
          <ProfileRow
            key={post.id}
            photoUrl={post.profile.photoUrl}
            name={`${post.profile.nickname}, ${post.profile.age}`}
            meta={[post.city?.name, post.title].filter(Boolean).join(" · ")}
            star={superLiked.has(post.id)}
            onPress={() => (canInteract ? void startChat(post) : undefined)}
          />
        ))
      )}
    </View>
  );

  const tabBar = (
    <View
      style={[
        styles.stickyTabs,
        {
          backgroundColor: colors.background,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ width: "100%" }}
        contentContainerStyle={styles.tabRow}
      >
        <TabButton
          label="Discover"
          active={tab === "discover"}
          onPress={() => setTab("discover")}
        />
        <TabButton
          label="Matches"
          count={conversations.length}
          active={tab === "matches"}
          onPress={() => setTab("matches")}
        />
        <TabButton
          label="Likes"
          count={likedPosts.length}
          active={tab === "likes"}
          onPress={() => setTab("likes")}
        />
      </ScrollView>
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingTop: 4,
        paddingBottom: bottomPadding,
        gap: 12,
      }}
      stickyHeaderIndices={canInteract ? [0] : [1]}
      showsVerticalScrollIndicator={false}
    >
      {!canInteract ? (
        <View style={{ paddingHorizontal: 20 }}>
          <View
            style={[styles.reviewBanner, { backgroundColor: colors.warningLight }]}
          >
            <MaterialCommunityIcons
              name="clock-outline"
              size={20}
              color={colors.warning}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.reviewTitle, { color: colors.text }]}>
                Your profile is under review
              </Text>
              <Text style={[styles.reviewText, { color: colors.textGray }]}>
                You can browse and like profiles now. Messaging unlocks once
                approved.
              </Text>
            </View>
          </View>
        </View>
      ) : null}
      {tabBar}
      <View style={{ paddingHorizontal: 20 }}>
        {tab === "discover" ? discover : tab === "matches" ? matches : likes}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stickyTabs: {
    width: "100%",
    alignSelf: "stretch",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "stretch",
  },
  tab: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabLabel: { fontSize: 14, fontWeight: "800", flexShrink: 1 },
  countBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  countText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  reviewBanner: {
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  reviewTitle: { fontSize: 13, fontWeight: "800" },
  reviewText: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  composerTriggerRow: { alignItems: "flex-end" },
  shareButton: {
    minHeight: 36,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  shareButtonText: { fontSize: 12.5, fontWeight: "800" },
  composer: { borderWidth: 1, borderRadius: 18, padding: 15 },
  composerTitle: { fontSize: 17, fontWeight: "800" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 48,
    fontSize: 14,
    marginTop: 8,
  },
  textArea: { minHeight: 96, paddingTop: 12, paddingBottom: 12 },
  primaryButton: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  primaryButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  bigCard: {
    width: "100%",
    aspectRatio: 0.8,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  bigCardPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  bigCardInitials: { fontSize: 72, fontWeight: "800" },
  cardGradient: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    padding: 18,
  },
  cardTopRow: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  verifiedText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  cardInfo: { gap: 4 },
  cardName: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  cardMetaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  cardMetaText: { color: "#fff", fontSize: 13.5, fontWeight: "600" },
  cardAbout: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 5,
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginTop: 16,
  },
  actionButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  emptyText: { fontSize: 13, lineHeight: 19, marginTop: 5, textAlign: "center" },
  smallButton: {
    marginTop: 14,
    minHeight: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  smallButtonText: { color: "#fff", fontSize: 13, fontWeight: "800" },
  row: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  rowPhoto: {
    width: 50,
    height: 50,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  rowPhotoText: { fontSize: 16, fontWeight: "800" },
  rowName: { fontSize: 15, fontWeight: "800" },
  rowMeta: { fontSize: 11.5, marginTop: 3 },
  rowBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  rowBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
});

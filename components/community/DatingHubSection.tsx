import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  useDatingConversations,
  useDatingProfiles,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, datingService } from "@/services/communityService";
import type {
  CityRef,
  DatingConversation,
  DatingLookingFor,
  DatingMyProfile,
  DatingPublicProfile,
} from "@/types/community";
import { mmkvStorage } from "@/utils/mmkvStorage";

type DatingTab = "discover" | "matches" | "likes";
type LikedEntry = { profile: DatingPublicProfile; superLike: boolean };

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
  onUnlike,
}: {
  photoUrl?: string | null;
  name: string;
  meta: string;
  count?: number;
  star?: boolean;
  onPress: () => void;
  onUnlike?: () => void;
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
      {onUnlike ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Unlike ${name}`}
          hitSlop={8}
          onPress={(event) => {
            event.stopPropagation();
            onUnlike();
          }}
          style={[styles.unlikeButton, { backgroundColor: colors.errorLight }]}
        >
          <MaterialCommunityIcons
            name="heart-off-outline"
            size={18}
            color={colors.error}
          />
        </Pressable>
      ) : null}
      <MaterialCommunityIcons
        name="chevron-right"
        size={22}
        color={colors.textLightGray}
      />
    </Pressable>
  );
}

function SwipeCard({
  children,
  onSwipeLeft,
  onSwipeRight,
}: {
  children: React.ReactNode;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
}) {
  const { colors } = useTheme();
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(0);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));
  const likeOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, 80], [0, 1], "clamp"),
  }));
  const nopeOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-80, 0], [1, 0], "clamp"),
  }));

  const gesture = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .failOffsetY([-24, 24])
    .onUpdate((event) => {
      translateX.value = event.translationX;
      rotate.value = event.translationX / 22;
    })
    .onEnd((event) => {
      if (event.translationX > 90) {
        translateX.value = withTiming(620, { duration: 220 }, (finished) => {
          if (finished) runOnJS(onSwipeRight)();
        });
      } else if (event.translationX < -90) {
        translateX.value = withTiming(-620, { duration: 220 }, (finished) => {
          if (finished) runOnJS(onSwipeLeft)();
        });
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
        rotate.value = withSpring(0, { damping: 18, stiffness: 180 });
      }
    });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width: "100%" }, cardStyle]}>
        {children}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.swipeStamp,
            styles.likeStamp,
            { borderColor: colors.success },
            likeOpacity,
          ]}
        >
          <Text style={[styles.swipeStampText, { color: colors.success }]}>
            LIKE
          </Text>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.swipeStamp,
            styles.nopeStamp,
            { borderColor: colors.error },
            nopeOpacity,
          ]}
        >
          <Text style={[styles.swipeStampText, { color: colors.error }]}>
            NOPE
          </Text>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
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
  const likesKey = `community:dating:likes:v2:${profile.id}`;
  const [tab, setTab] = useState<DatingTab>("discover");
  const [index, setIndex] = useState(0);
  const [likedEntries, setLikedEntries] = useState<LikedEntry[]>(
    () => mmkvStorage.getJSON<LikedEntry[]>(likesKey) ?? []
  );
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const canScroll = contentHeight > viewportHeight + 1;

  const targetGender = showMe === "ANYONE" ? undefined : showMe;
  const profilesQuery = useDatingProfiles(
    { gender: targetGender, city: city?.id },
    true
  );
  const conversationsQuery = useDatingConversations(canInteract);
  const conversations = conversationsQuery.data ?? [];

  const profiles = (
    profilesQuery.data?.pages.flatMap((page) => page.items) ?? []
  ).filter((item) => {
    if (item.id === profile.id) return false;
    if (showMe !== "ANYONE" && item.gender !== showMe) return false;
    return item.lookingFor === "ANYONE" || item.lookingFor === profile.gender;
  });

  const current = profiles[index] ?? null;
  const caughtUp = profiles.length > 0 && index >= profiles.length;
  const currentLike = current
    ? likedEntries.find((entry) => entry.profile.id === current.id)
    : undefined;

  useEffect(() => {
    mmkvStorage.setJSON(likesKey, likedEntries);
  }, [likesKey, likedEntries]);

  useEffect(() => {
    setIndex(0);
  }, [city?.id, showMe]);

  const advance = () => setIndex((value) => Math.min(value + 1, profiles.length));
  const rewind = () => setIndex((value) => Math.max(0, value - 1));

  const openChat = (conversationId: string) =>
    router.push({
      pathname: "/chats/dating/[conversationId]",
      params: { conversationId },
    });

  const startChat = async (target: DatingPublicProfile) => {
    try {
      const conversation = await datingService.startProfileConversation(target.id);
      await queryClient.invalidateQueries({
        queryKey: ["community", "dating", "conversations"],
      });
      openChat(conversation.id);
    } catch (error) {
      Alert.alert("Could not start chat", apiErrorMessage(error, "Please try again."));
    }
  };

  const unlike = (profileId: string) => {
    setLikedEntries((previous) =>
      previous.filter((entry) => entry.profile.id !== profileId)
    );
  };

  const toggleLike = (target: DatingPublicProfile) => {
    const existing = likedEntries.find((entry) => entry.profile.id === target.id);
    if (existing) {
      unlike(target.id);
      return;
    }
    setLikedEntries((previous) => [{ profile: target, superLike: false }, ...previous]);
    advance();
  };

  const toggleSuper = (target: DatingPublicProfile) => {
    const existing = likedEntries.find((entry) => entry.profile.id === target.id);
    if (!existing) {
      setLikedEntries((previous) => [{ profile: target, superLike: true }, ...previous]);
      advance();
      return;
    }
    setLikedEntries((previous) =>
      previous.map((entry) =>
        entry.profile.id === target.id
          ? { ...entry, superLike: !entry.superLike }
          : entry
      )
    );
  };

  const swipeLike = (target: DatingPublicProfile) => {
    if (!likedEntries.some((entry) => entry.profile.id === target.id)) {
      setLikedEntries((previous) => [
        { profile: target, superLike: false },
        ...previous,
      ]);
    }
    advance();
  };

  const discover = (
    <View style={{ gap: 12 }}>
      {profilesQuery.isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : profilesQuery.isError ? (
        <EmptyState
          icon="cloud-alert-outline"
          title="Could not load profiles"
          text="Check your connection and try again."
          action={{ label: "Try again", onPress: () => void profilesQuery.refetch() }}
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
        <View style={styles.deck}>
          {profiles.length > 1 ? (
            <>
              <View
                style={[
                  styles.stackLayer,
                  styles.stackBack,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <View
                style={[
                  styles.stackLayer,
                  styles.stackMid,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </>
          ) : null}
          <SwipeCard
            key={current.id}
            onSwipeLeft={advance}
            onSwipeRight={() => swipeLike(current)}
          >
          <View
            style={[
              styles.bigCard,
              {
                backgroundColor: colors.backgroundGray,
                borderColor: colors.border,
              },
            ]}
          >
          {current.photoUrl ? (
            <Image
              source={{ uri: current.photoUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.bigCardPlaceholder, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.bigCardInitials, { color: colors.primary }]}>
                {initials(current.nickname)}
              </Text>
            </View>
          )}

          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.82)"]}
            style={styles.cardGradient}
          >
            <View style={styles.cardTopRow}>
              {current.verified ? (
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
                    `${current.nickname}, ${current.age}`,
                    current.about || "Dating profile",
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
                {current.nickname}, {current.age}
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
                  {current.lookingFor === "WOMAN"
                    ? "Looking for a woman"
                    : current.lookingFor === "MAN"
                      ? "Looking for a man"
                      : "Open to anyone"}
                </Text>
              </View>
              <Text style={styles.cardAbout} numberOfLines={2}>
                {current.about || "No introduction yet."}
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
                  accessibilityRole="button"
                  accessibilityLabel={currentLike ? "Unlike" : "Like"}
                  onPress={() => toggleLike(current)}
                  style={[styles.actionButton, { backgroundColor: colors.primary }]}
                >
                  <MaterialCommunityIcons
                    name={currentLike ? "heart" : "heart-outline"}
                    size={25}
                    color="#fff"
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    currentLike?.superLike ? "Remove super like" : "Super like"
                  }
                  onPress={() => toggleSuper(current)}
                  style={[styles.actionButton, { backgroundColor: "#FFF8DE" }]}
                >
                  <MaterialCommunityIcons
                    name={currentLike?.superLike ? "star" : "star-outline"}
                    size={24}
                    color={colors.warning}
                  />
                </Pressable>
              </View>
            </View>
          </LinearGradient>
          </View>
          </SwipeCard>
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
      {likedEntries.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="No likes yet"
          text="Profiles you like from Discover will appear here."
        />
      ) : (
        likedEntries.map(({ profile: likedProfile, superLike }) => (
          <ProfileRow
            key={likedProfile.id}
            photoUrl={likedProfile.photoUrl}
            name={`${likedProfile.nickname}, ${likedProfile.age}`}
            meta={
              likedProfile.city?.name ||
              (likedProfile.lookingFor === "WOMAN"
                ? "Looking for a woman"
                : likedProfile.lookingFor === "MAN"
                  ? "Looking for a man"
                  : "Open to anyone")
            }
            star={superLike}
            onPress={() =>
              canInteract ? void startChat(likedProfile) : undefined
            }
            onUnlike={() => unlike(likedProfile.id)}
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
          count={likedEntries.length}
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
      showsVerticalScrollIndicator={canScroll}
      scrollEnabled={canScroll}
      bounces={canScroll}
      alwaysBounceVertical={false}
      onLayout={(event) =>
        setViewportHeight(event.nativeEvent.layout.height)
      }
      onContentSizeChange={(_, height) => setContentHeight(height)}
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
  deck: { position: "relative", paddingTop: 8, paddingBottom: 8 },
  stackLayer: {
    position: "absolute",
    borderRadius: 28,
    borderWidth: 1,
  },
  stackBack: { left: 16, right: 16, top: 0, bottom: 0, opacity: 0.5 },
  stackMid: { left: 8, right: 8, top: 4, bottom: 4, opacity: 0.75 },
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
    zIndex: 1,
  },
  swipeStamp: {
    position: "absolute",
    top: 28,
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    zIndex: 5,
  },
  likeStamp: { left: 24, transform: [{ rotate: "-8deg" }] },
  nopeStamp: { right: 24, transform: [{ rotate: "8deg" }] },
  swipeStampText: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 1,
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
  unlikeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { format } from "date-fns";
import { toast } from "sonner-native";
import {
  ago,
  KindBadge,
  noticeCover,
} from "@/components/community/CommunityCards";
import { promptLogin } from "@/components/community/ContactButtons";
import {
  ListingActions,
  expiryText,
} from "@/components/community/ListingPeriod";
import { BottomNav } from "@/components/navigation/BottomNav";
import { useAuth } from "@/hooks/useAuth";
import {
  isOpen,
  useLostFoundFormConfig,
  useMinePages,
  useMyKey,
  useNoticeFormConfig,
  useSection,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import {
  apiErrorMessage,
  lostFoundService,
  noticesService,
} from "@/services/communityService";
import type {
  EventPost,
  ListingPeriodInput,
  ListingRules,
  LostFoundPost,
} from "@/types/community";

type Tab = "notices" | "lost-found";

const STATUS: Record<string, string> = {
  ACTIVE: "Live",
  RESOLVED: "Resolved",
  EXPIRED: "Ended",
  SUSPENDED: "Taken down",
  REJECTED: "Rejected",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "C";

function StatusBadge({ status }: { status?: string }) {
  const { colors } = useTheme();
  const label = STATUS[status ?? "ACTIVE"] ?? "Live";
  const bad = status === "SUSPENDED" || status === "REJECTED";
  return (
    <Text
      style={[
        styles.badge,
        {
          backgroundColor: bad ? colors.errorLight : colors.successLight,
          color: bad ? colors.error : colors.success,
        },
      ]}
    >
      {label}
    </Text>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textGray }]}>{label}</Text>
    </View>
  );
}

function NoticeRow({
  post,
  canEdit,
  rules,
  refresh,
}: {
  post: EventPost;
  canEdit: boolean;
  rules?: ListingRules;
  refresh: () => void;
}) {
  const { colors } = useTheme();
  const [publishing, setPublishing] = useState(false);
  const cover = noticeCover(post);
  const takenDown = post.status === "SUSPENDED" || post.status === "REJECTED";
  const linkOnly = post.visibility === "UNLISTED";
  const canMakePublic = canEdit && !takenDown && linkOnly;

  const confirmMakePublic = () =>
    Alert.alert(
      "Make this notice public?",
      "Everyone will be able to find it in Notices and search. You can change this later with Edit.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Make public",
          onPress: async () => {
            setPublishing(true);
            try {
              await noticesService.update(post.id, { visibility: "PUBLIC" });
              refresh();
              toast.success("Your notice is now public");
            } catch (error) {
              toast.error(apiErrorMessage(error, "Could not update visibility"));
            } finally {
              setPublishing(false);
            }
          },
        },
      ],
    );

  return (
    <View style={[styles.row, { borderColor: colors.border, backgroundColor: colors.background }]}>
      <Pressable
        style={{ flex: 1, flexDirection: "row", gap: 10 }}
        onPress={() =>
          router.push({ pathname: "/community/notices/[id]", params: { id: post.id } })
        }
      >
        <View style={[styles.thumb, { backgroundColor: colors.backgroundGray }]}>
          {cover ? (
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <Text style={{ color: colors.textGray, fontSize: 10 }}>
              {post.eventTypeLabel ?? post.eventType}
            </Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>
            {post.title}
          </Text>
          <View style={styles.rowMeta}>
            <StatusBadge status={post.status} />
            {linkOnly ? (
              <View style={[styles.linkBadge, { backgroundColor: colors.primaryLight }]}>
                <MaterialCommunityIcons name="link-variant" size={11} color={colors.primary} />
                <Text style={[styles.linkBadgeText, { color: colors.primary }]}>Link only</Text>
              </View>
            ) : null}
            <Text style={{ color: colors.textGray, fontSize: 11 }}>
              {expiryText(post.expiresAt)}
            </Text>
          </View>
          <Text style={{ color: colors.textLightGray, fontSize: 11, marginTop: 2 }}>
            {ago(post.createdAt)}
          </Text>
        </View>
      </Pressable>

      {canEdit && !takenDown ? (
        <Pressable
          onPress={() => router.push({ pathname: "/community/post-notice", params: { edit: post.id } })}
          hitSlop={8}
        >
          <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>Edit</Text>
        </Pressable>
      ) : null}

      {canMakePublic ? (
        <View style={[styles.makePublicBar, { borderTopColor: colors.border }]}>
          <MaterialCommunityIcons name="link-variant" size={15} color={colors.textGray} />
          <Text style={[styles.makePublicHint, { color: colors.textGray }]}>
            Only people with the link can see this
          </Text>
          <Pressable
            onPress={confirmMakePublic}
            disabled={publishing}
            style={[styles.makePublicBtn, { backgroundColor: colors.primary }]}
            hitSlop={6}
            accessibilityRole="button"
          >
            {publishing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <MaterialCommunityIcons name="earth" size={15} color="#fff" />
            )}
            <Text style={styles.makePublicBtnText}>Make public</Text>
          </Pressable>
        </View>
      ) : null}

      {canEdit ? (
        <View style={{ width: "100%", marginTop: 6 }}>
          <ListingActions
            rules={rules}
            canRenew={post.status === "ACTIVE" || post.status === "EXPIRED"}
            onRenew={(value: ListingPeriodInput) =>
              noticesService.renew(post.id, value).then(refresh)
            }
            onDelete={() => noticesService.remove(post.id).then(refresh)}
          />
        </View>
      ) : null}
    </View>
  );
}

function LostRow({
  post,
  canEdit,
  rules,
  refresh,
  onResolve,
}: {
  post: LostFoundPost;
  canEdit: boolean;
  rules?: ListingRules;
  refresh: () => void;
  onResolve: () => void;
}) {
  const { colors } = useTheme();
  const cover = post.images[0]?.url ?? undefined;
  return (
    <View style={[styles.row, { borderColor: colors.border, backgroundColor: colors.background }]}>
      <Pressable
        style={{ flex: 1, flexDirection: "row", gap: 10 }}
        onPress={() =>
          router.push({ pathname: "/community/lost-found/[id]", params: { id: post.id } })
        }
      >
        <View style={[styles.thumb, { backgroundColor: colors.backgroundGray }]}>
          {cover ? (
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <Text style={{ color: colors.textGray, fontSize: 10 }}>No photo</Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <KindBadge kind={post.kind} />
            <StatusBadge status={post.status} />
          </View>
          <Text style={[styles.rowTitle, { color: colors.text, marginTop: 2 }]} numberOfLines={2}>
            {post.title}
          </Text>
          <Text style={{ color: colors.textGray, fontSize: 11, marginTop: 2 }}>
            {expiryText(post.expiresAt)} · {ago(post.createdAt)}
          </Text>
        </View>
      </Pressable>

      {canEdit && post.status === "ACTIVE" ? (
        <View style={{ alignItems: "flex-end", gap: 8 }}>
          <Pressable
            onPress={() => router.push({ pathname: "/community/post-lost-found", params: { edit: post.id } })}
            hitSlop={8}
          >
            <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>Edit</Text>
          </Pressable>
          <Pressable onPress={onResolve} hitSlop={8}>
            <Text style={{ color: colors.success, fontWeight: "700", fontSize: 13 }}>Resolved</Text>
          </Pressable>
        </View>
      ) : null}

      {canEdit ? (
        <View style={{ width: "100%", marginTop: 6 }}>
          <ListingActions
            rules={rules}
            canRenew={post.status === "ACTIVE" || post.status === "EXPIRED"}
            onRenew={(value: ListingPeriodInput) =>
              lostFoundService.renew(post.id, value).then(refresh)
            }
            onDelete={() => lostFoundService.remove(post.id).then(refresh)}
          />
        </View>
      ) : null}
    </View>
  );
}

export default function CommunityProfileScreen() {
  const { colors, spacing } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const myKey = useMyKey();

  const noticeSection = useSection("event_notices");
  const lostSection = useSection("lost_found");
  const noticesOpen = isOpen(noticeSection.state);
  const lostOpen = isOpen(lostSection.state);
  const canEditNotices = noticeSection.state === "ON";
  const canEditLost = lostSection.state === "ON";

  const profile = useQuery({
    queryKey: [...myKey, "notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isAuthenticated && noticesOpen,
    retry: false,
  });

  const noticeConfig = useNoticeFormConfig();
  const lostConfig = useLostFoundFormConfig();

  const notices = useMinePages<EventPost>([...myKey, "notices"], noticesService.mine, isAuthenticated && noticesOpen);
  const lost = useMinePages<LostFoundPost>(
    [...myKey, "lost-found"],
    lostFoundService.mine,
    isAuthenticated && lostOpen
  );

  const [tab, setTab] = useState<Tab>("notices");
  const activeTab: Tab =
    tab === "lost-found" && lostOpen ? "lost-found" : noticesOpen ? "notices" : "lost-found";

  const noticeItems = notices.data?.pages.flatMap((page) => page.items) ?? [];
  const lostItems = lost.data?.pages.flatMap((page) => page.items) ?? [];
  const activeNotices = noticeItems.filter((post) => (post.status ?? "ACTIVE") === "ACTIVE").length;
  const activeLost = lostItems.filter((post) => (post.status ?? "ACTIVE") === "ACTIVE").length;
  const total = noticeItems.length + lostItems.length;
  const hasMore = notices.hasNextPage || lost.hasNextPage;

  const displayName =
    profile.data?.displayName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Your community profile";
  const avatar = profile.data?.photoUrl || user?.avatar || null;
  const city = profile.data?.city?.name;
  const memberSince = profile.data?.createdAt
    ? format(new Date(profile.data.createdAt), "MMM yyyy")
    : null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });

  const resolve = (id: string) => {
    Alert.alert("Mark as resolved?", "It will leave the listings.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Resolved",
        onPress: async () => {
          try {
            await lostFoundService.resolve(id);
            await refresh();
            toast.success("Marked as resolved");
          } catch (error) {
            toast.error(apiErrorMessage(error, "Could not update the post"));
          }
        },
      },
    ]);
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>Your community profile</Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Sign in to see your posts and manage your community identity.
        </Text>
        <Text
          style={{ color: colors.primary, fontWeight: "700", marginTop: 12 }}
          onPress={promptLogin}
        >
          Sign in
        </Text>
      </View>
    );
  }

  if (noticeSection.isLoading || lostSection.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!noticesOpen && !lostOpen) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>Community is not available</Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Notices and Lost &amp; Found are not open right now.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 28 }}
      refreshControl={
        <RefreshControl
          refreshing={notices.isRefetching || lost.isRefetching}
          onRefresh={refresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* Profile card */}
      <View style={{ backgroundColor: colors.primary, height: 92 }} />
      <View style={{ paddingHorizontal: spacing.md }}>
        <View style={{ marginTop: -36, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.background, borderColor: colors.background },
            ]}
          >
            {avatar ? (
              <Image source={{ uri: avatar }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {initials(displayName)}
              </Text>
            )}
          </View>
          {noticesOpen ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: "/community/post-notice", params: { profile: "1" } })
              }
              style={[styles.outlineButton, { borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>
                {profile.data ? "Edit profile" : "Set up profile"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={[styles.profileName, { color: colors.text }]}>{displayName}</Text>
        <Text style={{ color: colors.textGray, fontSize: 13, marginTop: 2 }}>
          {[city, memberSince ? `Member since ${memberSince}` : null].filter(Boolean).join(" · ") ||
            "Add a city and photo to complete your community profile."}
        </Text>
        {profile.data?.about ? (
          <Text style={{ color: colors.textGray, fontSize: 14, marginTop: 6 }}>
            {profile.data.about}
          </Text>
        ) : null}

        {!profile.data && noticesOpen ? (
          <View style={[styles.setupCard, { borderColor: colors.border, backgroundColor: colors.backgroundPrimary }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: "700" }}>Set up your community profile</Text>
              <Text style={{ color: colors.textGray, fontSize: 12, marginTop: 2 }}>
                Your name and photo appear on every notice and lost &amp; found post.
              </Text>
            </View>
            <Pressable
              onPress={() =>
                router.push({ pathname: "/community/post-notice", params: { profile: "1" } })
              }
              style={[styles.primarySmall, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 12 }}>Set up</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Stats */}
        <View style={styles.stats}>
          <Stat value={activeNotices} label="Active notices" />
          <Stat value={activeLost} label="Active lost & found" />
          <Stat value={`${total}${hasMore ? "+" : ""}`} label="Total posts" />
        </View>

        {/* Tabs */}
        <View style={[styles.tabs, { borderColor: colors.border }]}>
          {noticesOpen && (
            <Pressable
              onPress={() => setTab("notices")}
              style={[styles.tab, activeTab === "notices" && { borderBottomColor: colors.primary }]}
            >
              <Text
                style={{
                  color: activeTab === "notices" ? colors.primary : colors.textGray,
                  fontWeight: "700",
                }}
              >
                Notices
              </Text>
            </Pressable>
          )}
          {lostOpen && (
            <Pressable
              onPress={() => setTab("lost-found")}
              style={[styles.tab, activeTab === "lost-found" && { borderBottomColor: colors.primary }]}
            >
              <Text
                style={{
                  color: activeTab === "lost-found" ? colors.primary : colors.textGray,
                  fontWeight: "700",
                }}
              >
                Lost &amp; Found
              </Text>
            </Pressable>
          )}
        </View>

        {/* Section content */}
        {activeTab === "notices" ? (
          notices.isLoading ? (
            <ActivityIndicator style={{ paddingVertical: 24 }} color={colors.primary} />
          ) : !noticeItems.length ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No notices yet</Text>
              <Text style={[styles.text, { color: colors.textGray }]}>
                Post a wedding, funeral, memorial, obituary or other event or notice.
              </Text>
              {canEditNotices ? (
                <Pressable
                  onPress={() => router.push("/community/post-notice")}
                  style={[styles.primarySmall, { backgroundColor: colors.primary, marginTop: 12 }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>Post Events & Notices</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              {noticeItems.map((post) => (
                <NoticeRow
                  key={post.id}
                  post={post}
                  canEdit={canEditNotices}
                  rules={noticeConfig.data?.listing}
                  refresh={refresh}
                />
              ))}
              {notices.hasNextPage ? (
                <Pressable
                  onPress={() => notices.fetchNextPage()}
                  disabled={notices.isFetchingNextPage}
                  style={{ paddingVertical: 12, alignItems: "center" }}
                >
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    {notices.isFetchingNextPage ? "Loading…" : "Load more"}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )
        ) : lost.isLoading ? (
          <ActivityIndicator style={{ paddingVertical: 24 }} color={colors.primary} />
        ) : !lostItems.length ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing posted yet</Text>
            <Text style={[styles.text, { color: colors.textGray }]}>
              Lost something? Found something? Help it get home.
            </Text>
            {canEditLost ? (
              <Pressable
                onPress={() => router.push("/community/post-lost-found")}
                style={[styles.primarySmall, { backgroundColor: colors.primary, marginTop: 12 }]}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>Post lost or found</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {lostItems.map((post) => (
              <LostRow
                key={post.id}
                post={post}
                canEdit={canEditLost}
                rules={lostConfig.data?.listing}
                refresh={refresh}
                onResolve={() => resolve(post.id)}
              />
            ))}
            {lost.hasNextPage ? (
              <Pressable
                onPress={() => lost.fetchNextPage()}
                disabled={lost.isFetchingNextPage}
                style={{ paddingVertical: 12, alignItems: "center" }}
              >
                <Text style={{ color: colors.primary, fontWeight: "700" }}>
                  {lost.isFetchingNextPage ? "Loading…" : "Load more"}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
      </ScrollView>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 6 },
  text: { fontSize: 14, textAlign: "center" },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 24, fontWeight: "800" },
  profileName: { fontSize: 22, fontWeight: "800", marginTop: 10 },
  outlineButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  setupCard: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  primarySmall: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  stats: { flexDirection: "row", gap: 8, marginTop: 16 },
  stat: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  statValue: { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2, textAlign: "center" },
  tabs: { flexDirection: "row", borderBottomWidth: 1, marginTop: 18, marginBottom: 12 },
  tab: { paddingVertical: 10, marginRight: 22, borderBottomWidth: 2, borderBottomColor: "transparent" },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 10,
  },
  thumb: { width: 64, height: 64, borderRadius: 8, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  rowMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 4 },
  badge: {
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    overflow: "hidden",
  },
  linkBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  linkBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  makePublicBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  makePublicHint: {
    flex: 1,
    fontSize: 12,
  },
  makePublicBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  makePublicBtnText: {
    color: "#fff",
    fontSize: 12.5,
    fontWeight: "700",
  },
  empty: { alignItems: "center", paddingVertical: 28 },
  emptyTitle: { fontSize: 16, fontWeight: "800", marginBottom: 4 },
});

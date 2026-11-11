import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BottomNav } from "@/components/navigation/BottomNav";
import { CommunitySearch } from "@/components/community/CommunitySearch";
import {
  LostFoundCard,
  NoticeCard,
} from "@/components/community/CommunityCards";
import { CityPickerField } from "@/components/community/CityPickerField";
import { promptLogin } from "@/components/community/ContactButtons";
import { DatingHubSection } from "@/components/community/DatingHubSection";
import { ChoiceChips } from "@/components/community/FormField";
import { useAuth } from "@/hooks/useAuth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  isOpen,
  useLostFound,
  useLostFoundFormConfig,
  useMyKey,
  useNoticeFormConfig,
  useNotices,
  useSections,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { noticesService } from "@/services/communityService";
import type {
  CityRef,
  EventPost,
  LostFoundKind,
  LostFoundPost,
} from "@/types/community";

type Tab = "notices" | "lost-found" | "dating";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "C";

export default function CommunityHubScreen() {
  const { colors, spacing } = useTheme();
  const { isAuthenticated } = useAuth();
  const myKey = useMyKey();

  const sections = useSections();
  const stateOf = (key: string) =>
    sections.data?.find((section) => section.key === key)?.state;
  const noticesState = stateOf("event_notices");
  const lostState = stateOf("lost_found");
  const datingState = stateOf("dating");
  const noticesOpen = isOpen(noticesState);
  const lostOpen = isOpen(lostState);
  const datingOpen = datingState === "ON";
  const canPostNotices = noticesState === "ON";
  const canPostLost = lostState === "ON";
  const anyPosting = canPostNotices || canPostLost;

  const [tab, setTab] = useState<Tab>("notices");
  const activeTab: Tab =
    tab === "dating" && datingOpen
      ? "dating"
      : tab === "lost-found" && lostOpen
      ? "lost-found"
      : noticesOpen
      ? "notices"
      : lostOpen
      ? "lost-found"
      : "dating";

  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q);
  const search = debouncedQ.trim().length >= 2 ? debouncedQ.trim() : undefined;

  const [eventType, setEventType] = useState("");
  const [noticeCity, setNoticeCity] = useState<CityRef | null>(null);
  const [kind, setKind] = useState<LostFoundKind | "ALL">("ALL");
  const [category, setCategory] = useState("ALL");
  const [lostCity, setLostCity] = useState<CityRef | null>(null);

  const noticeConfig = useNoticeFormConfig();
  const lostConfig = useLostFoundFormConfig();

  const profile = useQuery({
    queryKey: [...myKey, "notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isAuthenticated && isOpen(noticesState),
    retry: false,
  });

  const noticesQuery = useNotices(
    {
      eventType: eventType || undefined,
      city: noticeCity?.id,
      q: search,
    },
    activeTab === "notices"
  );
  const lostQuery = useLostFound(
    {
      kind: kind === "ALL" ? undefined : kind,
      category: category === "ALL" ? undefined : category,
      city: lostCity?.id,
      q: search,
    },
    activeTab === "lost-found"
  );

  const notices = noticesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const lostPosts = lostQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const activeQuery = activeTab === "notices" ? noticesQuery : lostQuery;
  const data: (EventPost | LostFoundPost)[] =
    activeTab === "dating" ? [] : activeTab === "notices" ? notices : lostPosts;

  const activeFlag = sections.data?.find(
    (section) => section.key === (activeTab === "notices" ? "event_notices" : "lost_found")
  );
  const readOnly = activeFlag?.state === "READ_ONLY";
  const banner = readOnly ? activeFlag?.bannerMessage : null;

  const avatar = profile.data?.photoUrl ?? null;

  const noticeTypes = useMemo(
    () => [
      { value: "", label: "All" },
      ...(noticeConfig.data?.eventTypes ?? []).map((item) => ({
        value: item.value,
        label: item.label,
      })),
    ],
    [noticeConfig.data]
  );
  const categories = [
    { value: "ALL", label: "All categories" },
    ...(lostConfig.data?.categories ?? []).map((item) => ({
      value: item.value,
      label: item.label,
    })),
  ];

  if (sections.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (sections.isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>Could not load Community</Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Check your connection and try again.
        </Text>
        <Text
          style={{ color: colors.primary, fontWeight: "700", marginTop: 8 }}
          onPress={() => sections.refetch()}
        >
          Try again
        </Text>
      </View>
    );
  }

  if (!noticesOpen && !lostOpen && !datingOpen) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]}>Community is not available</Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Notices and Lost &amp; Found are not open right now.
        </Text>
      </View>
    );
  }

  const header = (
    <View>
      {/* Profile / identity row */}
      <View style={styles.profileRow}>
        {isAuthenticated ? (
          <Pressable
            style={styles.profilePressable}
            onPress={() => router.push("/community-profile")}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              {avatar ? (
                <Image source={{ uri: avatar }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <Text style={styles.avatarText}>
                  {initials(profile.data?.displayName ?? "Community")}
                </Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                {profile.data?.displayName ?? "My community"}
              </Text>
              <Text style={[styles.profileSub, { color: colors.textGray }]} numberOfLines={1}>
                {profile.data
                  ? "My posts & profile"
                  : canPostNotices
                    ? "Set up your community profile"
                    : "View your posts"}
              </Text>
            </View>
            <Text style={{ color: colors.primary, fontWeight: "700" }}>Open</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.profilePressable} onPress={promptLogin}>
            <View style={[styles.avatar, { backgroundColor: colors.backgroundGray }]}>
              <Text style={[styles.avatarText, { color: colors.textGray }]}>?</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: colors.text }]}>Join the community</Text>
              <Text style={[styles.profileSub, { color: colors.textGray }]}>
                Sign in to post a notice or lost item
              </Text>
            </View>
            <Text style={{ color: colors.primary, fontWeight: "700" }}>Sign in</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.push(anyPosting ? "/community/post" : "/ads/create")}
          style={[styles.sellButton, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.sellText}>Sell / Post</Text>
        </Pressable>
      </View>

      {/* Section tabs */}
      <View style={[styles.tabs, { borderColor: colors.border }]}>
        {noticesOpen && (
          <Pressable
            onPress={() => setTab("notices")}
            style={[
              styles.tab,
              activeTab === "notices" && { borderBottomColor: colors.primary },
            ]}
          >
            <Text
              style={{
                color: activeTab === "notices" ? colors.primary : colors.textGray,
                fontWeight: "700",
              }}
            >
              Events &amp; Notices
            </Text>
          </Pressable>
        )}
        {lostOpen && (
          <Pressable
            onPress={() => setTab("lost-found")}
            style={[
              styles.tab,
              activeTab === "lost-found" && { borderBottomColor: colors.primary },
            ]}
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
        {datingOpen && (
          <Pressable
            onPress={() => setTab("dating")}
            style={[
              styles.tab,
              activeTab === "dating" && { borderBottomColor: colors.primary },
            ]}
          >
            <Text
              style={{
                color: activeTab === "dating" ? colors.primary : colors.textGray,
                fontWeight: "700",
              }}
            >
              Dating
            </Text>
          </Pressable>
        )}
      </View>

      {activeTab !== "dating" ? (
        <>
          <CommunitySearch
            value={q}
            onChange={setQ}
            placeholder={
              activeTab === "lost-found"
                ? "Search lost & found…"
                : "Search notices by title or description…"
            }
          />

          {banner ? (
            <View style={[styles.banner, { backgroundColor: colors.warningLight }]}>
              <Text style={{ color: colors.text, textAlign: "center" }}>{banner}</Text>
            </View>
          ) : null}

          {/* Filters */}
          <View style={{ marginTop: spacing.sm }}>
            {activeTab === "notices" ? (
              <>
                <ChoiceChips options={noticeTypes} value={eventType} onChange={setEventType} />
                <CityPickerField value={noticeCity} onChange={setNoticeCity} label="Filter by city" />
              </>
            ) : (
              <>
                <ChoiceChips
                  options={[
                    { value: "ALL" as const, label: "All" },
                    { value: "LOST" as const, label: "Lost" },
                    { value: "FOUND" as const, label: "Found" },
                  ]}
                  value={kind}
                  onChange={setKind}
                />
                {categories.length > 2 && (
                  <ChoiceChips options={categories} value={category} onChange={setCategory} />
                )}
                <CityPickerField value={lostCity} onChange={setLostCity} label="Filter by city" />
              </>
            )}
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        data={data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl
          refreshing={activeQuery.isRefetching}
          onRefresh={activeQuery.refetch}
          tintColor={colors.primary}
        />
      }
      onEndReached={() => activeQuery.hasNextPage && activeQuery.fetchNextPage()}
      onEndReachedThreshold={0.4}
      renderItem={({ item }) =>
        activeTab === "notices" ? (
          <NoticeCard post={item as EventPost} />
        ) : (
          <LostFoundCard post={item as LostFoundPost} />
        )
      }
      ListEmptyComponent={
        activeTab === "dating" ? (
          <DatingHubSection />
        ) : activeQuery.isLoading ? (
          <View style={{ paddingVertical: 32, alignItems: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : activeQuery.isError ? (
          <Text style={[styles.empty, { color: colors.error }]}>
            Could not load posts. Please try again.
          </Text>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {search ? "No results match your search." : "Nothing here yet."}
            </Text>
            <Text style={[styles.empty, { color: colors.textGray }]}>
              {activeTab === "notices"
                ? "Be the first to post a funeral, memorial or obituary notice."
                : "Lost something? Found something? Help it get home."}
            </Text>
            {anyPosting && !readOnly ? (
              <Pressable
                onPress={() =>
                  router.push(
                    activeTab === "notices"
                      ? "/community/post-notice"
                      : "/community/post-lost-found"
                  )
                }
                style={[styles.emptyButton, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>
                  {activeTab === "notices" ? "Post a notice" : "Post lost or found"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )
      }
      ListFooterComponent={
        activeQuery.isFetchingNextPage ? (
          <ActivityIndicator style={{ paddingVertical: 16 }} color={colors.primary} />
        ) : null
      }
      />
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 6 },
  text: { fontSize: 15, textAlign: "center" },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  profilePressable: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  profileName: { fontSize: 16, fontWeight: "800" },
  profileSub: { fontSize: 12, marginTop: 1 },
  sellButton: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  sellText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  tabs: { flexDirection: "row", borderBottomWidth: 1, marginBottom: 12 },
  tab: { paddingVertical: 10, marginRight: 20, borderBottomWidth: 2, borderBottomColor: "transparent" },
  banner: { borderRadius: 8, padding: 8, marginTop: 10 },
  emptyBox: { alignItems: "center", paddingVertical: 32 },
  emptyTitle: { fontSize: 16, fontWeight: "800", marginBottom: 4, textAlign: "center" },
  empty: { fontSize: 14, textAlign: "center", marginTop: 8 },
  emptyButton: { marginTop: 14, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
});

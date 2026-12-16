import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { toast } from "sonner-native";
import { BottomNav } from "@/components/navigation/BottomNav";
import {
  CommunityHeader,
  type SearchSuggestion,
} from "@/components/community/CommunityHeader";
import {
  LostFoundCard,
  NoticeCard,
  noticeCover,
} from "@/components/community/CommunityCards";
import { CityPickerField } from "@/components/community/CityPickerField";
import { promptLogin } from "@/components/community/ContactButtons";
import { useAuth } from "@/hooks/useAuth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  isOpen,
  useLostFound,
  useLostFoundFormConfig,
  useLostFoundSuggestions,
  useMinePages,
  useMyKey,
  useNoticeFormConfig,
  useNotices,
  useNoticeSuggestions,
  useSections,
} from "@/hooks/useCommunity";
import { useNotificationCount } from "@/hooks/useOneNightNotifications";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, noticesService } from "@/services/communityService";
import type {
  CityRef,
  EventPost,
  LostFoundKind,
  LostFoundPost,
} from "@/types/community";
import { mmkvStorage } from "@/utils/mmkvStorage";

type Tab = "notices" | "lost-found";

const LIST_TOP_PADDING = 6;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "C";

function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.primaryLight : colors.background,
                borderColor: active ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? colors.primary : colors.text },
                active && styles.chipTextActive,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function CommunityTabs({
  noticesOpen,
  lostOpen,
  activeTab,
  onSelect,
  onLayout,
  sticky = false,
}: {
  noticesOpen: boolean;
  lostOpen: boolean;
  activeTab: Tab;
  onSelect: (tab: Tab) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  sticky?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.tabs,
        { borderBottomColor: colors.border },
        sticky && styles.pinnedTabs,
      ]}
    >
      {noticesOpen ? (
        <TabButton
          label="Events & Notices"
          icon="bullhorn-outline"
          selected={activeTab === "notices"}
          onPress={() => onSelect("notices")}
        />
      ) : null}
      {lostOpen ? (
        <TabButton
          label="Lost & Found"
          icon="magnify"
          selected={activeTab === "lost-found"}
          onPress={() => onSelect("lost-found")}
        />
      ) : null}
    </View>
  );
}

export default function CommunityHubScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const myKey = useMyKey();
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const sections = useSections();
  const stateOf = (key: string) =>
    sections.data?.find((section) => section.key === key)?.state;
  const noticesState = stateOf("event_notices");
  const lostState = stateOf("lost_found");
  const noticesOpen = isOpen(noticesState);
  const lostOpen = isOpen(lostState);
  const canPostNotices = noticesState === "ON";
  const canPostLost = lostState === "ON";
  const anyPosting = canPostNotices || canPostLost;

  const availableTabs = useMemo(() => {
    const tabs: Tab[] = [];
    if (noticesOpen) tabs.push("notices");
    if (lostOpen) tabs.push("lost-found");
    return tabs;
  }, [noticesOpen, lostOpen]);

  const [selectedTab, setSelectedTab] = useState<Tab>("notices");
  const activeTab: Tab = availableTabs.includes(selectedTab)
    ? selectedTab
    : availableTabs[0] ?? "notices";

  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [tabsY, setTabsY] = useState(0);
  const [pinnedTabs, setPinnedTabs] = useState(false);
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

  const myNoticesQuery = useMinePages<EventPost>(
    [...myKey, "notices"],
    noticesService.mine,
    isAuthenticated && Boolean(user?.id) && noticesOpen,
  );
  const myUnlistedNotices = useMemo(
    () =>
      (myNoticesQuery.data?.pages.flatMap((page) => page.items) ?? []).filter(
        (post) =>
          (post.status ?? "ACTIVE") === "ACTIVE" &&
          post.visibility === "UNLISTED",
      ),
    [myNoticesQuery.data],
  );

  const confirmMakePublic = (post: EventPost) =>
    Alert.alert(
      "Make this notice public?",
      "Everyone will be able to find it in Events & Notices and search. You can change this later with Edit.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Make public",
          onPress: async () => {
            setPublishingId(post.id);
            try {
              await noticesService.update(post.id, { visibility: "PUBLIC" });
              await queryClient.invalidateQueries({ queryKey: ["community"] });
              toast.success("Your notice is now public");
            } catch (error) {
              toast.error(apiErrorMessage(error, "Could not update visibility"));
            } finally {
              setPublishingId(null);
            }
          },
        },
      ],
    );

  const noticesQuery = useNotices(
    {
      eventType: eventType || undefined,
      city: noticeCity?.id,
      q: search,
    },
    activeTab === "notices",
  );
  const lostQuery = useLostFound(
    {
      kind: kind === "ALL" ? undefined : kind,
      category: category === "ALL" ? undefined : category,
      city: lostCity?.id,
      q: search,
    },
    activeTab === "lost-found",
  );

  const noticeSuggestions = useNoticeSuggestions(
    search,
    searchOpen && activeTab === "notices",
  );
  const lostSuggestions = useLostFoundSuggestions(
    search,
    searchOpen && activeTab === "lost-found",
  );

  const notices = noticesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const lostPosts = lostQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const activeQuery = activeTab === "notices" ? noticesQuery : lostQuery;
  const data: (EventPost | LostFoundPost)[] =
    activeTab === "notices" ? notices : lostPosts;

  const activeFlag = sections.data?.find(
    (section) =>
      section.key === (activeTab === "notices" ? "event_notices" : "lost_found"),
  );
  const readOnly = activeFlag?.state === "READ_ONLY";
  const banner = readOnly ? activeFlag?.bannerMessage : null;

  const displayName =
    profile.data?.displayName ??
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ??
    "Community";
  const avatar = profile.data?.photoUrl ?? user?.avatar ?? null;
  const deviceToken = mmkvStorage.getItem("fcm_token");
  const { unreadCount } = useNotificationCount(user?.id, deviceToken);

  const noticeTypes = useMemo(
    () => [
      { value: "", label: "All" },
      ...(noticeConfig.data?.eventTypes ?? []).map((item) => ({
        value: item.value,
        label: item.label,
      })),
    ],
    [noticeConfig.data],
  );
  const categories = [
    { value: "ALL", label: "All categories" },
    ...(lostConfig.data?.categories ?? []).map((item) => ({
      value: item.value,
      label: item.label,
    })),
  ];

  const openPost = () => {
    if (!isAuthenticated) return promptLogin();
    router.push(anyPosting ? "/community/post" : "/ads/create");
  };

  const selectTab = (tab: Tab) => {
    setSelectedTab(tab);
    setSearchOpen(false);
    setQ("");
  };

  const openSearch = () => {
    setSearchOpen(true);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQ("");
  };

  const handleTabsLayout = (event: LayoutChangeEvent) => {
    setTabsY(event.nativeEvent.layout.y);
  };

  const handleListScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (!tabsY) return;
    const shouldPin =
      event.nativeEvent.contentOffset.y >= tabsY + LIST_TOP_PADDING - 1;
    if (shouldPin !== pinnedTabs) setPinnedTabs(shouldPin);
  };

  const showStickyTabs = pinnedTabs && !searchOpen;

  // The suggestions endpoint is selected by the active tab; the list itself
  // is still filtered by the server. Nothing is matched locally.
  const suggestionRows =
    activeTab === "notices"
      ? noticeSuggestions.data ?? []
      : lostSuggestions.data ?? [];
  const searchSuggestions: SearchSuggestion[] =
    searchOpen && search
      ? suggestionRows.map((suggestion) => ({
          label: suggestion.title,
          onPress: () => {
            setSearchOpen(false);
            setQ("");
            if (activeTab === "notices") {
              router.push({
                pathname: "/community/notices/[id]",
                params: { id: suggestion.id },
              });
            } else {
              router.push({
                pathname: "/community/lost-found/[id]",
                params: { id: suggestion.id },
              });
            }
          },
        }))
      : [];

  if (sections.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.backgroundPrimary }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (sections.isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.backgroundPrimary }]}>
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

  if (!noticesOpen && !lostOpen) {
    return (
      <View style={[styles.center, { backgroundColor: colors.backgroundPrimary }]}>
        <Text style={[styles.title, { color: colors.text }]}>Community is not available</Text>
        <Text style={[styles.text, { color: colors.textGray }]}>
          Notices and Lost &amp; Found are not open right now.
        </Text>
      </View>
    );
  }

  const header = (
    <View>
      <View style={[styles.joinCard, { backgroundColor: colors.primaryLight }]}>
        <View style={styles.joinCopy}>
            <Text style={[styles.joinTitle, { color: colors.text }]}>
              {isAuthenticated ? `Welcome, ${displayName.split(" ")[0]}` : "Join the community"}
            </Text>
            <Text style={[styles.joinText, { color: colors.textGray }]}>
              {isAuthenticated
                ? "Post events & notices, share updates, or find lost items."
                : "Post events & notices, share updates, or find lost items."}
            </Text>
            <View style={styles.joinActions}>
              {isAuthenticated ? (
                <Pressable
                  onPress={() => router.push("/community-profile")}
                  style={[
                    styles.joinSecondary,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                  accessibilityRole="button"
                >
                  <MaterialCommunityIcons
                    name="text-box-multiple-outline"
                    size={17}
                    color={colors.primary}
                  />
                  <Text style={[styles.joinSecondaryText, { color: colors.text }]}>
                    My posts
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={promptLogin}
                  style={[
                    styles.joinSecondary,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.joinSecondaryText, { color: colors.text }]}>
                    Sign in
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
          <View style={styles.bullhorn}>
            <MaterialCommunityIcons
              name="bullhorn"
              size={72}
              color={colors.primary}
              style={{ transform: [{ rotate: "-8deg" }] }}
            />
            <View style={[styles.spark, styles.sparkOne, { backgroundColor: colors.primary }]} />
            <View style={[styles.spark, styles.sparkTwo, { backgroundColor: colors.primary }]} />
            <View style={[styles.spark, styles.sparkThree, { backgroundColor: colors.primary }]} />
          </View>
      </View>

      <CommunityTabs
        noticesOpen={noticesOpen}
        lostOpen={lostOpen}
        activeTab={activeTab}
        onSelect={selectTab}
        onLayout={handleTabsLayout}
      />

      {banner ? (
        <View style={[styles.banner, { backgroundColor: colors.warningLight }]}>
          <Text style={{ color: colors.text, textAlign: "center" }}>{banner}</Text>
        </View>
      ) : null}

      {activeTab === "notices" ? (
        <FilterChips options={noticeTypes} value={eventType} onChange={setEventType} />
      ) : (
        <>
          <FilterChips
            options={[
              { value: "ALL" as const, label: "All" },
              { value: "LOST" as const, label: "Lost" },
              { value: "FOUND" as const, label: "Found" },
            ]}
            value={kind}
            onChange={setKind}
          />
          {categories.length > 2 ? (
            <FilterChips options={categories} value={category} onChange={setCategory} />
          ) : null}
        </>
      )}

      {activeTab === "notices" ? (
        <CityPickerField
          value={noticeCity}
          onChange={setNoticeCity}
          label="Filter by city"
          variant="card"
        />
      ) : (
        <CityPickerField
          value={lostCity}
          onChange={setLostCity}
          label="Filter by city"
          variant="card"
        />
      )}

      {activeTab === "notices" && !search && myUnlistedNotices.length > 0 ? (
        <View
          style={[
            styles.unlistedBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={styles.unlistedHeader}>
            <MaterialCommunityIcons name="link-variant" size={16} color={colors.primary} />
            <Text style={[styles.unlistedHeading, { color: colors.text }]}>
              Your private (link-only) notices
            </Text>
          </View>
          <Text style={[styles.unlistedSubtext, { color: colors.textGray }]}>
            Hidden from the public list — tap Make public when ready to share with everyone.
          </Text>
          {myUnlistedNotices.map((post, idx) => {
            const cover = noticeCover(post);
            const busy = publishingId === post.id;
            return (
              <View
                key={post.id}
                style={[
                  styles.unlistedRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                <Pressable
                  style={styles.unlistedMain}
                  onPress={() =>
                    router.push({ pathname: "/community/notices/[id]", params: { id: post.id } })
                  }
                >
                  <View style={[styles.unlistedThumb, { backgroundColor: colors.backgroundGray }]}>
                    {cover ? (
                      <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <MaterialCommunityIcons name="bullhorn-outline" size={18} color={colors.textGray} />
                    )}
                  </View>
                  <Text style={[styles.unlistedTitle, { color: colors.text }]} numberOfLines={2}>
                    {post.title}
                  </Text>
                </Pressable>
                {canPostNotices ? (
                  <Pressable
                    onPress={() => confirmMakePublic(post)}
                    disabled={busy}
                    style={[styles.makePublicPill, { backgroundColor: colors.primary }]}
                    hitSlop={6}
                    accessibilityRole="button"
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <MaterialCommunityIcons name="earth" size={15} color="#fff" />
                    )}
                    <Text style={styles.makePublicPillText}>Make public</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.backgroundPrimary }}>
      <CommunityHeader
        avatarUrl={avatar}
        initials={initials(displayName)}
        showAvatar={isAuthenticated}
        onAvatarPress={() =>
          isAuthenticated ? router.push("/community-profile") : promptLogin()
        }
        onSearchPress={openSearch}
        onBellPress={() => (isAuthenticated ? router.push("/notifications") : promptLogin())}
        unreadCount={unreadCount}
        searchOpen={searchOpen}
        searchQuery={q}
        onSearchQueryChange={setQ}
        onSearchClose={closeSearch}
        searchPlaceholder={
          activeTab === "lost-found"
            ? "Search lost & found…"
            : "Search notices by title or description…"
        }
        suggestions={searchSuggestions}
      />

      <View style={{ flex: 1 }}>
        <FlatList
          style={{ flex: 1 }}
          data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: LIST_TOP_PADDING,
          paddingBottom: 116 + insets.bottom,
        }}
        keyboardShouldPersistTaps="handled"
        onScroll={handleListScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={header}
        refreshControl={
          activeQuery ? (
            <RefreshControl
              refreshing={activeQuery.isRefetching}
              onRefresh={() => {
                void activeQuery.refetch();
                if (activeTab === "notices" && isAuthenticated && Boolean(user?.id) && noticesOpen) {
                  void myNoticesQuery.refetch();
                }
              }}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        onEndReached={() => {
          if (activeQuery?.hasNextPage) void activeQuery.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        renderItem={({ item }) =>
          activeTab === "notices" ? (
            <NoticeCard post={item as EventPost} />
          ) : (
            <LostFoundCard post={item as LostFoundPost} />
          )
        }
        ListEmptyComponent={
          activeQuery?.isLoading ? (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : activeQuery?.isError ? (
            <Text style={[styles.empty, { color: colors.error }]}>
              Could not load posts. Please try again.
            </Text>
          ) : (
            <View style={[styles.emptyBox, { backgroundColor: colors.background }]}>
              <MaterialCommunityIcons
                name={activeTab === "notices" ? "bullhorn-outline" : "magnify"}
                size={32}
                color={colors.primary}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {search ? "No results match your search." : "Nothing here yet."}
              </Text>
              <Text style={[styles.empty, { color: colors.textGray }]}>
                {activeTab === "notices"
                  ? "Be the first to post a wedding, funeral or other event or notice."
                  : "Lost something? Found something? Help it get home."}
              </Text>
              {anyPosting && !readOnly ? (
                <Pressable
                  onPress={() =>
                    router.push(
                      activeTab === "notices"
                        ? "/community/post-notice"
                        : "/community/post-lost-found",
                    )
                  }
                  style={[styles.emptyButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>
                    {activeTab === "notices" ? "Post Events & Notices" : "Post lost or found"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
        ListFooterComponent={
          activeQuery?.isFetchingNextPage ? (
            <ActivityIndicator style={{ paddingVertical: 16 }} color={colors.primary} />
          ) : null
        }
      />

      {showStickyTabs ? (
        <View
          style={[
            styles.stickyTabs,
            {
              backgroundColor: colors.backgroundPrimary,
              shadowColor: colors.text,
            },
          ]}
        >
          <CommunityTabs
            noticesOpen={noticesOpen}
            lostOpen={lostOpen}
            activeTab={activeTab}
            onSelect={selectTab}
            sticky
          />
        </View>
      ) : null}
      </View>

      {anyPosting && !readOnly ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a community post"
          onPress={openPost}
          style={[
            styles.fab,
            {
              backgroundColor: colors.primary,
              bottom: 76 + insets.bottom,
              shadowColor: colors.text,
            },
          ]}
        >
          <MaterialCommunityIcons name="plus" size={26} color="#fff" />
        </Pressable>
      ) : null}

      <BottomNav />
    </View>
  );
}

function TabButton({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.tabButton}>
      <MaterialCommunityIcons
        name={icon}
        size={23}
        color={selected ? colors.primary : colors.textGray}
      />
      <Text
        style={[
          styles.tabLabel,
          { color: selected ? colors.primary : colors.textGray },
          selected && styles.tabLabelActive,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {selected ? (
        <View style={[styles.tabUnderline, { backgroundColor: colors.primary }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 6 },
  text: { fontSize: 15, textAlign: "center" },
  joinCard: {
    borderRadius: 22,
    padding: 16,
    paddingRight: 104,
    marginBottom: 18,
    overflow: "hidden",
  },
  joinCopy: { gap: 4 },
  joinTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  joinText: { fontSize: 14, lineHeight: 20, marginTop: 2 },
  joinActions: { flexDirection: "row", gap: 8, marginTop: 12, flexWrap: "wrap" },
  joinSecondary: {
    flexDirection: "row",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 43,
    alignItems: "center",
    justifyContent: "center",
  },
  joinSecondaryText: { fontSize: 14, fontWeight: "700" },
  unlistedBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    marginBottom: 14,
    gap: 6,
  },
  unlistedHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  unlistedHeading: {
    fontSize: 14,
    fontWeight: "800",
  },
  unlistedSubtext: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 2,
  },
  unlistedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
    paddingBottom: 2,
  },
  unlistedMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  unlistedThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  unlistedTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
  },
  makePublicPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  makePublicPillText: {
    color: "#fff",
    fontSize: 12.5,
    fontWeight: "700",
  },
  bullhorn: { position: "absolute", right: 2, bottom: -2, width: 100, height: 110 },
  spark: { position: "absolute", height: 3, borderRadius: 3, opacity: 0.9 },
  sparkOne: { width: 18, top: 14, left: -2, transform: [{ rotate: "-28deg" }] },
  sparkTwo: { width: 12, top: 4, left: 18, transform: [{ rotate: "-52deg" }] },
  sparkThree: { width: 13, bottom: 28, left: -4, transform: [{ rotate: "12deg" }] },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    marginBottom: 14,
  },
  pinnedTabs: { marginBottom: 0 },
  stickyTabs: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 20,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    paddingTop: 2,
    paddingBottom: 11,
    gap: 4,
  },
  tabLabel: { fontSize: 12.5, fontWeight: "600" },
  tabLabelActive: { fontWeight: "800" },
  tabUnderline: {
    position: "absolute",
    bottom: -1,
    height: 3,
    width: "72%",
    borderRadius: 3,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipText: { fontSize: 14, fontWeight: "500" },
  chipTextActive: { fontWeight: "800" },
  banner: { borderRadius: 12, padding: 10, marginBottom: 12 },
  emptyBox: {
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 32,
    alignItems: "center",
    marginTop: 4,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", marginTop: 10, marginBottom: 4, textAlign: "center" },
  empty: { fontSize: 14, textAlign: "center", marginTop: 4, lineHeight: 20 },
  emptyButton: { marginTop: 16, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  fab: {
    position: "absolute",
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});

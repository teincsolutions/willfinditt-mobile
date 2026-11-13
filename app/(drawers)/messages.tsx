import ChatListItem from "@/components/chat/ChatListItem";
import DrawerHeaderToggle from "@/components/drawer/DrawerHeaderToggle";
import { SearchBar } from "@/components/search/SearchBar";
import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import { Header } from "@/components/ui/Header";
import { BottomNav } from "@/components/navigation/BottomNav";
import IconButton from "@/components/ui/IconButton";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "@/hooks/useAuth";
import { useChats } from "@/hooks/useChats";
import {
  isOpen,
  useDatingConversations,
  useMyDatingProfile,
  useSection,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import type { DatingConversation } from "@/types/community";
import { Chat } from "@/types/chat";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import Drawer from "expo-router/drawer";
import { MessageText1 } from "iconsax-react-nativejs";
import {
  useCallback,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const relativeTime = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "D";

function DatingConversationRow({
  conversation,
  onPress,
}: {
  conversation: DatingConversation;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  const peer = conversation.peerProfile;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.datingRow,
        {
          backgroundColor: pressed ? colors.backgroundGray : colors.background,
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
        },
      ]}
    >
      <View style={[styles.datingAvatar, { backgroundColor: colors.primaryLight }]}>
        {peer?.photoUrl ? (
          <Image
            source={{ uri: peer.photoUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : (
          <AppText style={{ color: colors.primary, fontWeight: "800" }}>
            {initials(peer?.nickname ?? "D")}
          </AppText>
        )}
      </View>
      <View style={{ flex: 1, marginLeft: spacing.md, minWidth: 0 }}>
        <View style={styles.datingTopRow}>
          <AppText
            variant="md"
            fontWeight="medium"
            style={{ color: colors.text, flex: 1 }}
            numberOfLines={1}
          >
            {peer?.nickname ?? "Dating member"}
          </AppText>
          <AppText variant="xs" style={{ color: colors.textGray }}>
            {relativeTime(conversation.updatedAt)}
          </AppText>
        </View>
        <View style={styles.datingBottomRow}>
          <AppText
            variant="sm"
            style={{ color: colors.textGray, flex: 1 }}
            numberOfLines={1}
          >
            {conversation.unreadCount > 0
              ? `${conversation.unreadCount} new message${
                  conversation.unreadCount > 1 ? "s" : ""
                }`
              : "Dating conversation"}
          </AppText>
          {conversation.unreadCount > 0 ? (
            <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
              <AppText style={styles.unreadText}>
                {conversation.unreadCount > 9 ? "9+" : conversation.unreadCount}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function SectionTitle({
  icon,
  title,
}: {
  icon: ComponentProps<typeof Feather>["name"];
  title: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={[
        styles.sectionTitle,
        { paddingHorizontal: spacing.md, backgroundColor: colors.backgroundPrimary },
      ]}
    >
      <Feather name={icon} size={14} color={colors.textGray} />
      <AppText
        variant="xs"
        style={{ color: colors.textGray, fontWeight: "700", letterSpacing: 0.6 }}
      >
        {title.toUpperCase()}
      </AppText>
    </View>
  );
}

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { icons, spacing, colors } = useTheme();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const {
    data: chatsData,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetchingNextPage,
    isRefetching,
  } = useChats({ limit: 20, search: searchQuery || undefined });

  const datingSection = useSection("dating");
  const datingOpen = isOpen(datingSection.state);
  const datingProfileQuery = useMyDatingProfile(!!user?.id && datingOpen);
  const datingProfile = datingProfileQuery.data ?? null;
  const datingChatOpen =
    datingOpen &&
    (datingProfile?.status === "ACTIVE" || datingProfile?.status === "HIDDEN");
  const datingQuery = useDatingConversations(datingChatOpen);
  const datingConversations = datingQuery.data ?? [];
  const showDating = datingConversations.length > 0 && !searchQuery;
  const refetchDatingProfile = useRef(datingProfileQuery.refetch);
  refetchDatingProfile.current = datingProfileQuery.refetch;

  // Approval happens outside the app; refresh the dating gate when Messages
  // regains focus so conversations appear without restarting.
  useFocusEffect(
    useCallback(() => {
      if (datingOpen) void refetchDatingProfile.current();
    }, [datingOpen])
  );

  const chats: Chat[] =
    chatsData?.pages
      .flatMap((page) => page.data)
      .filter((chat) => !!chat.lastMessage) || [];

  const handleSearch = () => {
    setSearchQuery(query);
  };

  const handleClearSearch = () => {
    setQuery("");
    setSearchQuery("");
  };

  const renderEmptyState = () => {
    if (showDating) return null;
    if (isLoading) {
      return (
        <AppView
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: spacing.xl,
          }}
        >
          <ActivityIndicator size="large" color={colors.primary} />
        </AppView>
      );
    }

    return (
      <AppView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: spacing.md,
        }}
      >
        <MessageText1 size={64} color={colors.iconGray} variant="Bulk" />
        <AppText
          variant="lg"
          style={{
            color: colors.textGray,
            textAlign: "center",
            marginTop: spacing.md,
          }}
        >
          {searchQuery ? "No chats found" : "No messages yet"}
        </AppText>
        <AppText
          variant="sm"
          style={{
            color: colors.textGray,
            textAlign: "center",
            marginTop: spacing.sm,
          }}
        >
          {searchQuery
            ? "Try a different search term"
            : datingOpen
              ? "Start a conversation from Discover or a marketplace listing."
              : "Start a conversation by contacting a seller"}
        </AppText>
      </AppView>
    );
  };

  const renderHeader = () => {
    if (!isRefetching || isLoading) return null;

    return (
      <AppView
        style={{
          padding: spacing.md,
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </AppView>
    );
  };

  const renderListHeader = () => (
    <View>
      {showDating ? (
        <View>
          <SectionTitle icon="heart" title="Dating" />
          {datingConversations.map((conversation) => (
            <DatingConversationRow
              key={conversation.id}
              conversation={conversation}
              onPress={() =>
                router.push({
                  pathname: "/chats/dating/[conversationId]",
                  params: { conversationId: conversation.id },
                })
              }
            />
          ))}
        </View>
      ) : null}

      {showDating && chats.length > 0 ? (
        <SectionTitle icon="shopping-bag" title="Marketplace" />
      ) : null}

      {renderHeader()}
    </View>
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) return null;

    return (
      <AppView
        style={{
          padding: spacing.md,
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </AppView>
    );
  };

  return (
    <AppView style={{ flex: 1, backgroundColor: colors.backgroundPrimary }}>
      <Drawer.Screen
        options={{
          header: () => (
            <Header
              left={<DrawerHeaderToggle style={{ marginStart: 0 }} />}
              right={
                <IconButton
                  onPress={() => setShowSearch(!showSearch)}
                  icon={
                    <Feather
                      name="search"
                      size={icons.md}
                      color={colors.iconBlack}
                    />
                  }
                />
              }
              title={"Messages"}
              containerStyle={{
                paddingHorizontal: spacing.md,
                paddingBottom: spacing.sm,
              }}
            >
              {showSearch && (
                <SearchBar
                  value={query}
                  onChangeText={setQuery}
                  onClear={handleClearSearch}
                  onSubmit={handleSearch}
                  placeholder="Search contacts..."
                  showSearchButton
                  autoFocus
                />
              )}
            </Header>
          ),
        }}
      />
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: insets.bottom + spacing.md,
        }}
        data={chats}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ChatListItem
            onPress={() =>
              router.push({
                pathname: "/chats/[chatId]",
                params: { chatId: item.id },
              })
            }
            chat={item}
            currentUserId={user?.id || ""}
          />
        )}
        ListHeaderComponent={renderListHeader()}
        ListEmptyComponent={renderEmptyState()}
        ListFooterComponent={renderFooter()}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
      />
      <BottomNav />
    </AppView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 12,
    paddingBottom: 7,
  },
  datingRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  datingAvatar: {
    width: 50,
    height: 50,
    borderRadius: 17,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  datingTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  datingBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 3,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  unreadText: { color: "#fff", fontSize: 9.5, fontWeight: "800" },
});

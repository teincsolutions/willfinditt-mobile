import { ReactNode } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner-native";
import { ago } from "@/components/community/CommunityCards";
import { promptLogin } from "@/components/community/ContactButtons";
import {
  ListingActions,
  expiryText,
} from "@/components/community/ListingPeriod";
import {
  isOpen,
  useLostFoundFormConfig,
  useMinePages,
  useMyKey,
  useNoticeFormConfig,
  useSection,
} from "@/hooks/useCommunity";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import {
  apiErrorMessage,
  lostFoundService,
  noticesService,
} from "@/services/communityService";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Live",
  RESOLVED: "Resolved",
  EXPIRED: "Ended",
  SUSPENDED: "Taken down",
  REJECTED: "Rejected",
};

function Row({
  title,
  subtitle,
  onOpen,
  actions,
  footer,
}: {
  title: string;
  subtitle: string;
  onOpen: () => void;
  actions?: { label: string; onPress: () => void }[];
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={styles.rowTop}>
        <Pressable style={{ flex: 1 }} onPress={onOpen}>
          <Text style={{ color: colors.text, fontWeight: "700" }} numberOfLines={2}>
            {title}
          </Text>
          <Text style={{ color: colors.textGray, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
        </Pressable>
        {actions?.map((a) => (
          <Text key={a.label} onPress={a.onPress} style={[styles.action, { color: colors.primary }]}>
            {a.label}
          </Text>
        ))}
      </View>
      {footer}
    </View>
  );
}

function MoreButton({
  show,
  loading,
  onPress,
}: {
  show: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  if (!show) return null;
  return (
    <Text
      onPress={loading ? undefined : onPress}
      style={{ color: colors.primary, fontWeight: "700", textAlign: "center", paddingVertical: 12 }}
    >
      {loading ? "Loading…" : "Load more"}
    </Text>
  );
}

function Notices() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const myKey = useMyKey();
  const section = useSection("event_notices");
  const config = useNoticeFormConfig();
  const canEdit = section.state === "ON";
  const profile = useQuery({
    queryKey: [...myKey, "notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isOpen(section.state),
  });
  const posts = useMinePages([...myKey, "notices"], noticesService.mine, isOpen(section.state));
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });
  if (!isOpen(section.state)) return null;

  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={[styles.h2, { color: colors.text }]}>Events & Notices</Text>
      {profile.data && (
        <Text style={{ color: colors.textGray, marginBottom: 8 }}>
          Posting as {profile.data.displayName}
          {canEdit && (
            <Text
              style={{ color: colors.primary, fontWeight: "700" }}
              onPress={() => router.push({ pathname: "/community/post-notice", params: { profile: "1" } })}
            >
              {"  "}Edit profile
            </Text>
          )}
        </Text>
      )}
      {items.length ? (
        items.map((p) => {
          const takenDown = p.status === "SUSPENDED" || p.status === "REJECTED";
          return (
            <Row
              key={p.id}
              title={p.title}
              subtitle={`${STATUS_LABEL[p.status ?? "ACTIVE"]}${p.visibility === "UNLISTED" ? " · Link only" : ""} · ${ago(p.createdAt)} · ${expiryText(p.expiresAt)}`}
              onOpen={() => router.push({ pathname: "/community/notices/[id]", params: { id: p.id } })}
              actions={
                canEdit && !takenDown
                  ? [{ label: "Edit", onPress: () => router.push({ pathname: "/community/post-notice", params: { edit: p.id } }) }]
                  : []
              }
              footer={
                canEdit ? (
                  <ListingActions
                    rules={config.data?.listing}
                    canRenew={p.status === "ACTIVE" || p.status === "EXPIRED"}
                    onRenew={(v) => noticesService.renew(p.id, v).then(refresh)}
                    onDelete={() => noticesService.remove(p.id).then(refresh)}
                  />
                ) : null
              }
            />
          );
        })
      ) : (
        <Text style={{ color: colors.textGray }}>
          {posts.isLoading
            ? "Loading…"
            : posts.isError
              ? "Could not load your notices."
              : "You haven't posted any notices."}
        </Text>
      )}
      <MoreButton
        show={Boolean(posts.hasNextPage)}
        loading={posts.isFetchingNextPage}
        onPress={() => posts.fetchNextPage()}
      />
    </View>
  );
}

function LostFound() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const myKey = useMyKey();
  const section = useSection("lost_found");
  const config = useLostFoundFormConfig();
  const canEdit = section.state === "ON";
  const posts = useMinePages([...myKey, "lost-found"], lostFoundService.mine, isOpen(section.state));
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });
  if (!isOpen(section.state)) return null;

  const resolve = (id: string) =>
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

  return (
    <View>
      <Text style={[styles.h2, { color: colors.text }]}>Lost & Found</Text>
      {items.length ? (
        items.map((p) => (
          <Row
            key={p.id}
            title={`${p.kind === "LOST" ? "Lost" : "Found"}: ${p.title}`}
            subtitle={`${STATUS_LABEL[p.status ?? "ACTIVE"]} · ${ago(p.createdAt)} · ${expiryText(p.expiresAt)}`}
            onOpen={() => router.push({ pathname: "/community/lost-found/[id]", params: { id: p.id } })}
            actions={
              canEdit && p.status === "ACTIVE"
                ? [
                    { label: "Edit", onPress: () => router.push({ pathname: "/community/post-lost-found", params: { edit: p.id } }) },
                    { label: "Resolved", onPress: () => resolve(p.id) },
                  ]
                : []
            }
            footer={
              canEdit ? (
                <ListingActions
                  rules={config.data?.listing}
                  canRenew={p.status === "ACTIVE" || p.status === "EXPIRED"}
                  onRenew={(v) => lostFoundService.renew(p.id, v).then(refresh)}
                  onDelete={() => lostFoundService.remove(p.id).then(refresh)}
                />
              ) : null
            }
          />
        ))
      ) : (
        <Text style={{ color: colors.textGray }}>
          {posts.isLoading
            ? "Loading…"
            : posts.isError
              ? "Could not load your posts."
              : "You haven't posted anything."}
        </Text>
      )}
      <MoreButton
        show={Boolean(posts.hasNextPage)}
        loading={posts.isFetchingNextPage}
        onPress={() => posts.fetchNextPage()}
      />
    </View>
  );
}

export default function MyCommunityPostsScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16 }}
    >
      {isAuthenticated ? (
        <>
          <Notices />
          <LostFound />
        </>
      ) : (
        <Text style={{ color: colors.primary, fontWeight: "700" }} onPress={promptLogin}>
          Log in to see your posts
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 18, fontWeight: "800", marginBottom: 8 },
  row: { borderBottomWidth: 1, paddingVertical: 12 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  action: { fontWeight: "700" },
});

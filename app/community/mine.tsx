import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner-native";
import { ago } from "@/components/community/CommunityCards";
import { promptLogin } from "@/components/community/ContactButtons";
import { isOpen, useSection } from "@/hooks/useCommunity";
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
  SUSPENDED: "Taken down",
  REJECTED: "Rejected",
};

function Row({
  title,
  subtitle,
  onOpen,
  actions,
}: {
  title: string;
  subtitle: string;
  onOpen: () => void;
  actions?: { label: string; onPress: () => void }[];
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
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
  );
}

function Notices() {
  const { colors } = useTheme();
  const section = useSection("event_notices");
  const canEdit = section.state === "ON";
  const profile = useQuery({
    queryKey: ["community", "my-notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isOpen(section.state),
  });
  const posts = useQuery({
    queryKey: ["community", "my-notices"],
    queryFn: noticesService.mine,
    enabled: isOpen(section.state),
  });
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
      {posts.data?.items.length ? (
        posts.data.items.map((p) => (
          <Row
            key={p.id}
            title={p.title}
            subtitle={`${STATUS_LABEL[p.status ?? "ACTIVE"]}${p.visibility === "UNLISTED" ? " · Link only" : ""} · ${ago(p.createdAt)}`}
            onOpen={() => router.push({ pathname: "/community/notices/[id]", params: { id: p.id } })}
            actions={
              canEdit && p.status !== "REJECTED"
                ? [{ label: "Edit", onPress: () => router.push({ pathname: "/community/post-notice", params: { edit: p.id } }) }]
                : []
            }
          />
        ))
      ) : (
        <Text style={{ color: colors.textGray }}>
          {posts.isLoading ? "Loading…" : "You haven't posted any notices."}
        </Text>
      )}
    </View>
  );
}

function LostFound() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const section = useSection("lost_found");
  const canEdit = section.state === "ON";
  const posts = useQuery({
    queryKey: ["community", "my-lost-found"],
    queryFn: lostFoundService.mine,
    enabled: isOpen(section.state),
  });
  if (!isOpen(section.state)) return null;

  const resolve = (id: string) =>
    Alert.alert("Mark as resolved?", "It will leave the listings.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Resolved",
        onPress: async () => {
          try {
            await lostFoundService.resolve(id);
            queryClient.invalidateQueries({ queryKey: ["community"] });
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
      {posts.data?.items.length ? (
        posts.data.items.map((p) => (
          <Row
            key={p.id}
            title={`${p.kind === "LOST" ? "Lost" : "Found"}: ${p.title}`}
            subtitle={`${STATUS_LABEL[p.status]} · ${ago(p.createdAt)}`}
            onOpen={() => router.push({ pathname: "/community/lost-found/[id]", params: { id: p.id } })}
            actions={
              canEdit && p.status === "ACTIVE"
                ? [
                    { label: "Edit", onPress: () => router.push({ pathname: "/community/post-lost-found", params: { edit: p.id } }) },
                    { label: "Resolved", onPress: () => resolve(p.id) },
                  ]
                : []
            }
          />
        ))
      ) : (
        <Text style={{ color: colors.textGray }}>
          {posts.isLoading ? "Loading…" : "You haven't posted anything."}
        </Text>
      )}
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
  action: { fontWeight: "700" },
});

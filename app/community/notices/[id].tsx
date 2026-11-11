import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { SectionGate } from "@/components/community/SectionGate";
import { noticeTypeLabel } from "@/components/community/CommunityCards";
import { ShareButton } from "@/components/community/ShareButton";
import { ChatButton } from "@/components/community/ContactButtons";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { noticesService } from "@/services/communityService";

function NoticeDetail({ readOnly }: { readOnly: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const query = useQuery({
    // Unlisted notices need a signed-in user, so auth is part of the key.
    queryKey: ["community", "notice", id, isAuthenticated],
    queryFn: () => noticesService.get(id),
    retry: false,
  });

  if (query.isLoading) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  }
  const post = query.data;
  if (!post) {
    return (
      <View style={{ padding: 24, alignItems: "center" }}>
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

  const deceased = post.images.find((i) => i.role === "DECEASED_PHOTO");
  const poster = post.images.find((i) => i.role === "POSTER");
  const gallery = post.images.filter((i) => i.role === "GALLERY");

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={{ color: colors.primary, fontWeight: "700" }}>
        {noticeTypeLabel(post)}
      </Text>
      <Text style={[styles.title, { color: colors.text }]}>{post.title}</Text>

      {(deceased || poster) && (
        <View style={styles.row}>
          {deceased && (
            <View style={{ flex: 1 }}>
              <Image source={{ uri: deceased.url ?? undefined }} style={styles.photo} contentFit="cover" />
              <Text style={[styles.caption, { color: colors.textGray }]}>In loving memory</Text>
            </View>
          )}
          {poster && (
            <View style={{ flex: 1 }}>
              <Image source={{ uri: poster.url ?? undefined }} style={styles.photo} contentFit="contain" />
              <Text style={[styles.caption, { color: colors.textGray }]}>
                Poster / obituary
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={[styles.box, { borderColor: colors.border }]}>
        {post.eventAt && (
          <Text style={{ color: colors.text }}>
            <Text style={{ fontWeight: "700" }}>When: </Text>
            {format(new Date(post.eventAt), "EEEE d MMMM yyyy, h:mm a")}
          </Text>
        )}
        {(post.venue || post.city) && (
          <Text style={{ color: colors.text, marginTop: 4 }}>
            <Text style={{ fontWeight: "700" }}>Where: </Text>
            {[post.venue, post.city?.name].filter(Boolean).join(", ")}
          </Text>
        )}
      </View>

      <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22, marginBottom: 16 }}>
        {post.body}
      </Text>

      {gallery.length > 0 && (
        <View style={styles.gallery}>
          {gallery.map((g) => (
            <Image key={g.sortOrder} source={{ uri: g.url ?? undefined }} style={styles.thumb} contentFit="cover" />
          ))}
        </View>
      )}

      <Pressable
        onPress={() =>
          router.push({
            pathname: "/community/notices/profile/[id]",
            params: { id: post.profile.id },
          })
        }
        style={[styles.box, { borderColor: colors.border }]}
      >
        <Text style={{ color: colors.textGray, fontSize: 12 }}>Posted by</Text>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          {post.profile.displayName}
        </Text>
      </Pressable>

      <ChatButton
        startChat={() => noticesService.chat(post.id)}
        disabled={readOnly}
        label={readOnly ? "Messaging paused" : "Message the family"}
      />
      <ShareButton title={post.title} path={`/notices/${post.id}`} />
      <Text style={{ color: colors.textLightGray, fontSize: 12, marginBottom: 32 }}>
        Posted {format(new Date(post.createdAt), "d MMM yyyy")}
        {post.visibility === "UNLISTED" ? " · Only people with the link" : ""}
      </Text>
    </ScrollView>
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
  title: { fontSize: 22, fontWeight: "800", marginVertical: 6 },
  row: { flexDirection: "row", gap: 12, marginVertical: 12 },
  photo: { width: "100%", aspectRatio: 4 / 5, borderRadius: 10, backgroundColor: "#eee" },
  caption: { fontSize: 12, marginTop: 4 },
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16 },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  thumb: { width: "31%", aspectRatio: 1, borderRadius: 8 },
});

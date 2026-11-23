import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { SectionGate } from "@/components/community/SectionGate";
import { OwnerPostActions } from "@/components/community/OwnerPostActions";
import { KindBadge } from "@/components/community/CommunityCards";
import {
  ChatButton,
  RevealPhoneButton,
} from "@/components/community/ContactButtons";
import { useTheme } from "@/hooks/useTheme";
import { ShareButton } from "@/components/community/ShareButton";
import { lostFoundService } from "@/services/communityService";

function Detail({ readOnly }: { readOnly: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const query = useQuery({
    queryKey: ["community", "lost-found-post", id],
    queryFn: () => lostFoundService.get(id),
    retry: false,
  });

  if (query.isLoading) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  }
  const post = query.data;
  if (!post) {
    return (
      <Text style={{ color: colors.text, textAlign: "center", marginTop: 40 }}>
        Post not found. It may have ended or been removed.
      </Text>
    );
  }
  const resolved = post.resolved;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <KindBadge kind={post.kind} />
        {post.categoryLabel ? (
          <Text style={{ color: colors.textGray, fontSize: 12 }}>{post.categoryLabel}</Text>
        ) : null}
        {resolved && (
          <Text style={[styles.resolved, { backgroundColor: colors.backgroundGray, color: colors.text }]}>
            Resolved
          </Text>
        )}
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{post.title}</Text>
      <OwnerPostActions kind="lost" id={post.id} />

      {post.images.length > 0 && (
        <View style={styles.gallery}>
          {post.images.map((img) => (
            <Image key={img.sortOrder} source={{ uri: img.url ?? undefined }} style={styles.thumb} contentFit="cover" />
          ))}
        </View>
      )}

      <View style={[styles.box, { borderColor: colors.border }]}>
        {(post.place || post.city) && (
          <Text style={{ color: colors.text }}>
            <Text style={{ fontWeight: "700" }}>Where: </Text>
            {[post.place, post.city?.name].filter(Boolean).join(", ")}
          </Text>
        )}
        {post.happenedAt && (
          <Text style={{ color: colors.text, marginTop: 4 }}>
            <Text style={{ fontWeight: "700" }}>When: </Text>
            {format(new Date(post.happenedAt), "d MMMM yyyy")}
          </Text>
        )}
        <Text style={{ color: colors.textGray, marginTop: 4 }}>
          Posted by {post.posterName} · {format(new Date(post.createdAt), "d MMM yyyy")}
        </Text>
      </View>

      <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22, marginBottom: 20 }}>
        {post.body}
      </Text>

      {resolved ? (
        <Text style={{ color: colors.textGray, marginBottom: 16 }}>
          The poster marked this as resolved.
        </Text>
      ) : (
        <>
          <ChatButton
            startChat={() => lostFoundService.chat(post.id)}
            disabled={readOnly}
            label={readOnly ? "Messaging paused" : "Message"}
          />
          {post.hasPhone && (
            <RevealPhoneButton reveal={() => lostFoundService.revealPhone(post.id)} />
          )}
        </>
      )}
      <ShareButton title={post.title} path={`/lost-and-found/${post.id}`} />
      <Text style={{ color: colors.textLightGray, fontSize: 12, marginBottom: 32 }}>
        Meet in a public place. Never pay a &quot;reward&quot; before you see the item.
      </Text>
    </ScrollView>
  );
}

export default function LostFoundPostScreen() {
  return (
    <SectionGate section="lost_found">
      {({ readOnly }) => <Detail readOnly={readOnly} />}
    </SectionGate>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: "800", marginVertical: 8 },
  resolved: {
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  thumb: { width: "48%", aspectRatio: 1, borderRadius: 10 },
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16 },
});

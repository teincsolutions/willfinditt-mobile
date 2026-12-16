import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { SectionGate } from "@/components/community/SectionGate";
import { OwnerPostActions } from "@/components/community/OwnerPostActions";
import { ExtraDetailsList } from "@/components/community/ExtraFields";
import { PostPhotos } from "@/components/community/PostPhotos";
import { KindBadge } from "@/components/community/CommunityCards";
import {
  ChatButton,
  RevealPhoneButton,
} from "@/components/community/ContactButtons";
import { COMMUNITY_POST_STALE_MS, isPostGone } from "@/hooks/useCommunity";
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
    staleTime: COMMUNITY_POST_STALE_MS,
  });
  // A failed refetch keeps the old data, so a post that was suspended,
  // rejected or deleted would otherwise stay on screen.
  const gone = isPostGone(query.error);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (gone) {
      void queryClient.invalidateQueries({ queryKey: ["community", "lost-found"] });
    }
  }, [gone, queryClient]);

  if (query.isLoading) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  }
  const post = gone ? undefined : query.data;
  if (!post) {
    return (
      <Text style={{ color: colors.text, textAlign: "center", marginTop: 40 }}>
        Post not found. It may have ended or been removed.
      </Text>
    );
  }
  const resolved = post.resolved;
  const photos = post.images
    .filter((img) => img.url)
    .map((img) => ({ url: img.url as string }));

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
      <OwnerPostActions kind="lost" id={post.id} readOnly={readOnly} />

      <PostPhotos photos={photos} part="top" />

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

      <ExtraDetailsList details={post.extraDetails} />

      <PostPhotos photos={photos} part="more" />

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
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16 },
});

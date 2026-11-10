import { ActivityIndicator, FlatList, Linking, Text, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SectionGate } from "@/components/community/SectionGate";
import { NoticeCard } from "@/components/community/CommunityCards";
import { useNotices } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { noticesService } from "@/services/communityService";

function ProfileView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const profile = useQuery({
    queryKey: ["community", "notice-profile", id],
    queryFn: () => noticesService.profile(id),
    retry: false,
  });
  const posts = useNotices({ profile: id });
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];

  if (profile.isLoading) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  }
  const p = profile.data;
  if (!p) {
    return (
      <Text style={{ color: colors.text, textAlign: "center", marginTop: 40 }}>
        Profile not found.
      </Text>
    );
  }
  const phones = [p.phone1, p.phone2].filter(Boolean) as string[];

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: 16 }}
      renderItem={({ item }) => <NoticeCard post={item} />}
      onEndReached={() => posts.hasNextPage && posts.fetchNextPage()}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {p.photoUrl ? (
              <Image
                source={{ uri: p.photoUrl }}
                style={{ width: 64, height: 64, borderRadius: 32 }}
              />
            ) : (
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: colors.primaryLight,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.primary, fontSize: 24, fontWeight: "800" }}>
                  {p.displayName.charAt(0)}
                </Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800" }}>
                {p.displayName}
              </Text>
              {p.city && <Text style={{ color: colors.textGray }}>{p.city.name}</Text>}
            </View>
          </View>
          {phones.map((ph) => (
            <Text
              key={ph}
              onPress={() => Linking.openURL(`tel:${ph.replace(/[^\d+]/g, "")}`)}
              style={{ color: colors.primary, fontWeight: "700", marginTop: 8 }}
            >
              Call {ph}
            </Text>
          ))}
          {p.about ? (
            <Text style={{ color: colors.text, marginTop: 12 }}>{p.about}</Text>
          ) : null}
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16, marginTop: 20 }}>
            Notices
          </Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={{ color: colors.textGray }}>No current notices.</Text>
      }
    />
  );
}

export default function NoticeProfileScreen() {
  return <SectionGate section="event_notices">{() => <ProfileView />}</SectionGate>;
}

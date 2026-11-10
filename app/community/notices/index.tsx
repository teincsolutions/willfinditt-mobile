import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SectionGate } from "@/components/community/SectionGate";
import { EVENT_TYPE_LABELS, NoticeCard } from "@/components/community/CommunityCards";
import { ChoiceChips } from "@/components/community/FormField";
import { useNotices } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import type { EventType } from "@/types/community";

const FILTERS: { value: EventType | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  ...(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((v) => ({
    value: v,
    label: EVENT_TYPE_LABELS[v],
  })),
];

function NoticesList({ readOnly }: { readOnly: boolean }) {
  const { colors } = useTheme();
  const [type, setType] = useState<EventType | "ALL">("ALL");
  const query = useNotices({ eventType: type === "ALL" ? undefined : type });
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 16 }}
      renderItem={({ item }) => <NoticeCard post={item} />}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />
      }
      onEndReached={() => query.hasNextPage && query.fetchNextPage()}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View>
          <Text style={{ color: colors.textGray, marginBottom: 12 }}>
            Funerals, memorials, obituaries and other notices.
          </Text>
          {!readOnly && (
            <Pressable
              onPress={() => router.push("/community/post-notice")}
              style={{
                backgroundColor: colors.primary,
                padding: 12,
                borderRadius: 10,
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Post a notice</Text>
            </Pressable>
          )}
          <ChoiceChips options={FILTERS} value={type} onChange={setType} />
        </View>
      }
      ListEmptyComponent={
        query.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text style={{ color: colors.textGray, textAlign: "center", marginTop: 32 }}>
            {query.isError ? "Could not load notices." : "No notices yet."}
          </Text>
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null
      }
    />
  );
}

export default function NoticesScreen() {
  return (
    <SectionGate section="event_notices">
      {({ readOnly }) => <NoticesList readOnly={readOnly} />}
    </SectionGate>
  );
}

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
import { NoticeCard } from "@/components/community/CommunityCards";
import { ChoiceChips } from "@/components/community/FormField";
import { CityPickerField } from "@/components/community/CityPickerField";
import { useNoticeFormConfig, useNotices } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import type { CityRef, EventType } from "@/types/community";

function NoticesList({ readOnly }: { readOnly: boolean }) {
  const { colors } = useTheme();
  const [type, setType] = useState<EventType | "ALL">("ALL");
  // Types are admin-managed; chips show the active ones.
  const { data: config } = useNoticeFormConfig();
  const FILTERS: { value: EventType | "ALL"; label: string }[] = [
    { value: "ALL", label: "All" },
    ...(config?.eventTypes ?? []).map((t) => ({ value: t.value, label: t.label })),
  ];
  const [city, setCity] = useState<CityRef | null>(null);
  const query = useNotices({
    eventType: type === "ALL" ? undefined : type,
    city: city?.id,
  });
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
            Weddings, funerals, memorials, obituaries and other events and notices.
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
              <Text style={{ color: "#fff", fontWeight: "700" }}>Post Events & Notices</Text>
            </Pressable>
          )}
          <ChoiceChips options={FILTERS} value={type} onChange={setType} />
          <CityPickerField value={city} onChange={setCity} label="Filter by city" />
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

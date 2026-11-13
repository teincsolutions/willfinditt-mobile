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
import { LostFoundCard } from "@/components/community/CommunityCards";
import { ChoiceChips } from "@/components/community/FormField";
import { CityPickerField } from "@/components/community/CityPickerField";
import { useLostFound, useLostFoundFormConfig } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import type { CityRef, LostFoundKind } from "@/types/community";

const KINDS: { value: LostFoundKind | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "LOST", label: "Lost" },
  { value: "FOUND", label: "Found" },
];

function LostFoundList({ readOnly }: { readOnly: boolean }) {
  const { colors } = useTheme();
  const [kind, setKind] = useState<LostFoundKind | "ALL">("ALL");
  // Categories are admin-managed; chips show the active ones.
  const [category, setCategory] = useState("ALL");
  const { data: config } = useLostFoundFormConfig();
  const categoryOptions = [
    { value: "ALL", label: "All categories" },
    ...(config?.categories ?? []).map((c) => ({ value: c.value, label: c.label })),
  ];
  const [city, setCity] = useState<CityRef | null>(null);
  const query = useLostFound({
    kind: kind === "ALL" ? undefined : kind,
    category: category === "ALL" ? undefined : category,
    city: city?.id,
  });
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 16 }}
      renderItem={({ item }) => <LostFoundCard post={item} />}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />
      }
      onEndReached={() => query.hasNextPage && query.fetchNextPage()}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View>
          <Text style={{ color: colors.textGray, marginBottom: 12 }}>
            Lost something? Found something? Help it get home.
          </Text>
          {!readOnly && (
            <Pressable
              onPress={() => router.push("/community/post-lost-found")}
              style={{
                backgroundColor: colors.primary,
                padding: 12,
                borderRadius: 10,
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Post lost or found</Text>
            </Pressable>
          )}
          <ChoiceChips options={KINDS} value={kind} onChange={setKind} />
          {categoryOptions.length > 2 && (
            <ChoiceChips options={categoryOptions} value={category} onChange={setCategory} />
          )}
          <CityPickerField value={city} onChange={setCity} label="Filter by city" />
        </View>
      }
      ListEmptyComponent={
        query.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text style={{ color: colors.textGray, textAlign: "center", marginTop: 32 }}>
            {query.isError ? "Could not load posts." : "Nothing posted yet."}
          </Text>
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null
      }
    />
  );
}

export default function LostFoundScreen() {
  return (
    <SectionGate section="lost_found">
      {({ readOnly }) => <LostFoundList readOnly={readOnly} />}
    </SectionGate>
  );
}

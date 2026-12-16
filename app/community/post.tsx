import { useEffect } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text } from "react-native";
import { router } from "expo-router";
import { useSections } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";

/**
 * "Sell" asks for the post type first (plan v3 decision 3). When no
 * community section is open for posting it goes straight to the ad form,
 * so nothing changes while the sections are off.
 */
export default function PostChooserScreen() {
  const { colors } = useTheme();
  const { data, isLoading, isError } = useSections();
  const on = (key: string) => data?.find((f) => f.key === key)?.state === "ON";
  const notices = on("event_notices");
  const lostFound = on("lost_found");
  const anyOpen = notices || lostFound;

  useEffect(() => {
    if (isError || (!isLoading && !anyOpen)) router.replace("/ads/create");
  }, [isLoading, isError, anyOpen]);

  if (isLoading || !anyOpen) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;
  }

  const options = [
    {
      href: "/ads/create" as const,
      title: "Sell an item or ad",
      text: "Products, services, property, jobs and everything else.",
      show: true,
    },
    {
      href: "/community/post-notice" as const,
      title: "Post Events & Notices",
      text: "Weddings, funerals, memorials, obituaries and other events and notices.",
      show: notices,
    },
    {
      href: "/community/post-lost-found" as const,
      title: "Post lost or found",
      text: "Report something you lost or something you found.",
      show: lostFound,
    },
  ].filter((o) => o.show);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16 }}
    >
      {options.map((o) => (
        <Pressable
          key={o.href}
          onPress={() => router.push(o.href)}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 18,
            marginBottom: 12,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>
            {o.title}
          </Text>
          <Text style={{ color: colors.textGray, marginTop: 4 }}>{o.text}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

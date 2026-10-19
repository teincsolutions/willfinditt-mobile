import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import { useTheme } from "@/hooks/useTheme";
import { useCategoryBySlug } from "@/hooks/useCategories";
import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";
import { ActivityIndicator } from "react-native";

/**
 * Universal-link entry point for website category URLs: /category/{slug}.
 * Resolves the slug to a category id and hands off to the results screen,
 * which already knows how to filter by category.
 */
export default function CategoryDeepLinkScreen() {
  const { colors, spacing } = useTheme();
  const { slug = "" } = useLocalSearchParams<{ slug: string }>();
  const { data: category, isLoading } = useCategoryBySlug(slug);

  if (isLoading) {
    return (
      <AppView
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText
          variant="sm"
          style={{ color: colors.textGray, marginTop: spacing.sm }}
        >
          Opening category...
        </AppText>
      </AppView>
    );
  }

  if (!category?.id) {
    return <Redirect href="/search" />;
  }

  return (
    <Redirect
      href={{
        pathname: "/results",
        params: { categoryId: category.id },
      }}
    />
  );
}

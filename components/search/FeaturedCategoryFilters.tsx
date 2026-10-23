import { useCategoryFields } from "@/hooks/useCategoryFields";
import { useSearchFilters } from "@/hooks/useSearchFilters";
import { useTheme } from "@/hooks/useTheme";
import { Category, CategoryField, FeaturedPriceBand } from "@/types";
import { Image } from "expo-image";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import AppText from "@/components/ui/AppText";
import FilterChip from "@/components/ui/FilterChip";

interface FeaturedCategoryFiltersProps {
  categoryId: string;
  category?: Category;
}

type FieldFilter = { categoryFieldId: string; value: string | string[] };

type FeaturedItem =
  | {
      kind: "price";
      id: string;
      order: number;
      label: string;
      display: "chips" | "buttons" | "cards";
      bands: FeaturedPriceBand[];
    }
  | {
      kind: "field";
      id: string;
      order: number;
      sortOrder: number;
      label: string;
      display: "chips" | "buttons" | "cards";
      field: CategoryField;
    };

const ELIGIBLE_TYPES = ["SELECT", "CHECKBOX"];

function getSelectedValues(
  filters: FieldFilter[] | undefined,
  fieldId: string,
): string[] {
  const filter = filters?.find((item) => item.categoryFieldId === fieldId);
  if (!filter) return [];
  return Array.isArray(filter.value) ? filter.value : [filter.value];
}

function upsertField(
  filters: FieldFilter[] | undefined,
  fieldId: string,
  value: string | string[] | null,
): FieldFilter[] {
  const without = (filters || []).filter(
    (item) => item.categoryFieldId !== fieldId,
  );
  if (
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return without;
  }
  return [...without, { categoryFieldId: fieldId, value }];
}

function Monogram({ label, size = 36 }: { label: string; size?: number }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[
        styles.monogram,
        {
          width: size,
          height: size,
          borderRadius: radius.sm,
          backgroundColor: colors.primaryLight,
        },
      ]}
    >
      <AppText variant="sm" style={{ color: colors.primary, fontWeight: "700" }}>
        {label.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

export default function FeaturedCategoryFilters({
  categoryId,
  category,
}: FeaturedCategoryFiltersProps) {
  const { colors, spacing, radius } = useTheme();
  const { data: fields, isLoading } = useCategoryFields(categoryId);
  const { filters, setCategoryFields, setPriceRange } = useSearchFilters();

  // Child categories inherit the parent's price config when they have none,
  // matching the category-field fallback used by the API.
  const priceCategory = category?.featuredPriceEnabled
    ? category
    : category?.parent?.featuredPriceEnabled
      ? category.parent
      : undefined;

  const items: FeaturedItem[] = [];

  const bands = (priceCategory?.featuredPriceBands || []).filter(
    (band) => band && typeof band.label === "string" && band.label.trim(),
  );
  if (priceCategory && bands.length > 0) {
    items.push({
      kind: "price",
      id: "price",
      order: priceCategory.featuredPriceOrder ?? 0,
      label: priceCategory.featuredPriceLabel || "Price",
      display: priceCategory.featuredPriceDisplay || "buttons",
      bands,
    });
  }

  (fields || [])
    .filter(
      (field) =>
        field.showInFeaturedFilters &&
        ELIGIBLE_TYPES.includes(field.type) &&
        Array.isArray(field.options) &&
        field.options.length > 0,
    )
    .forEach((field) => {
      items.push({
        kind: "field",
        id: field.id,
        order: field.featuredOrder ?? 0,
        sortOrder: field.sortOrder ?? 0,
        label: field.label,
        display: field.featuredDisplay || "chips",
        field,
      });
    });

  items.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    if (a.kind !== b.kind) return a.kind === "price" ? -1 : 1;
    const aSort = a.kind === "field" ? a.sortOrder : 0;
    const bSort = b.kind === "field" ? b.sortOrder : 0;
    if (aSort !== bSort) return aSort - bSort;
    return a.id.localeCompare(b.id);
  });

  if (isLoading && items.length === 0) {
    return (
      <View style={{ paddingHorizontal: spacing.md, marginTop: spacing.md }}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (items.length === 0) return null;

  const selectedPriceBand = (band: FeaturedPriceBand) =>
    (filters?.priceMin ?? undefined) === band.min &&
    (filters?.priceMax ?? undefined) === band.max;

  const handlePriceSelect = (band: FeaturedPriceBand) => {
    if (selectedPriceBand(band)) {
      setPriceRange(undefined, undefined);
      return;
    }
    setPriceRange(band.min, band.max);
  };

  const handleFieldSelect = (field: CategoryField, value: string) => {
    const selected = getSelectedValues(filters?.categoryFields as FieldFilter[], field.id);

    if (field.type === "CHECKBOX") {
      const next = selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value];
      setCategoryFields(upsertField(filters?.categoryFields as FieldFilter[], field.id, next));
      return;
    }

    const next = selected[0] === value ? null : value;
    setCategoryFields(upsertField(filters?.categoryFields as FieldFilter[], field.id, next));
  };

  const renderOption = (
    display: "chips" | "buttons" | "cards",
    label: string,
    selected: boolean,
    onPress: () => void,
    icon?: string,
  ) => {
    if (display === "chips") {
      return (
        <FilterChip
          key={`${label}-${selected}`}
          label={label}
          selected={selected}
          onPress={onPress}
          icon={
            icon ? (
              <Image
                source={{ uri: icon }}
                style={{ width: 18, height: 18 }}
                contentFit="contain"
              />
            ) : undefined
          }
        />
      );
    }

    const isCard = display === "cards";
    return (
      <Pressable
        key={`${label}-${selected}`}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        style={[
          isCard ? styles.card : styles.button,
          {
            backgroundColor: selected ? colors.primary : colors.background,
            borderColor: selected ? colors.primary : colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        {isCard ? (
          icon ? (
            <Image
              source={{ uri: icon }}
              style={{ width: 44, height: 44 }}
              contentFit="contain"
            />
          ) : (
            <Monogram label={label} size={44} />
          )
        ) : icon ? (
          <Image
            source={{ uri: icon }}
            style={{ width: 22, height: 22 }}
            contentFit="contain"
          />
        ) : null}
        <AppText
          variant="sm"
          style={{
            color: selected ? colors.textWhite : colors.text,
            fontWeight: selected ? "600" : "400",
            textAlign: isCard ? "center" : "left",
          }}
        >
          {label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={{ marginTop: spacing.md }}>
      {items.map((item) => {
        const hasSelection =
          item.kind === "price"
            ? filters?.priceMin !== undefined || filters?.priceMax !== undefined
            : getSelectedValues(
                filters?.categoryFields as FieldFilter[],
                item.field.id,
              ).length > 0;

        return (
          <View
            key={`${item.kind}-${item.id}`}
            style={{ marginBottom: spacing.md }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: spacing.md,
                marginBottom: spacing.sm,
              }}
            >
              <AppText
                variant="sm"
                style={{
                  color: colors.text,
                  fontWeight: "700",
                  textTransform: "uppercase",
                }}
              >
                {item.label}
              </AppText>
              {hasSelection && (
                <Pressable
                  onPress={() =>
                    item.kind === "price"
                      ? setPriceRange(undefined, undefined)
                      : setCategoryFields(
                          upsertField(
                            filters?.categoryFields as FieldFilter[],
                            item.field.id,
                            null,
                          ),
                        )
                  }
                >
                  <AppText
                    variant="sm"
                    style={{ color: colors.primary, fontWeight: "600" }}
                  >
                    Clear
                  </AppText>
                </Pressable>
              )}
            </View>

            {item.display === "chips" ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: spacing.md,
                  gap: spacing.sm,
                }}
              >
                {item.kind === "price"
                  ? item.bands.map((band) =>
                      renderOption(
                        item.display,
                        band.label,
                        selectedPriceBand(band),
                        () => handlePriceSelect(band),
                      ),
                    )
                  : item.field.options?.map((option) =>
                      renderOption(
                        item.display,
                        option.label,
                        getSelectedValues(
                          filters?.categoryFields as FieldFilter[],
                          item.field.id,
                        ).includes(option.value),
                        () => handleFieldSelect(item.field, option.value),
                        option.icon,
                      ),
                    )}
              </ScrollView>
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  paddingHorizontal: spacing.md,
                  gap: spacing.sm,
                }}
              >
                {item.kind === "price"
                  ? item.bands.map((band) =>
                      renderOption(
                        item.display,
                        band.label,
                        selectedPriceBand(band),
                        () => handlePriceSelect(band),
                      ),
                    )
                  : item.field.options?.map((option) =>
                      renderOption(
                        item.display,
                        option.label,
                        getSelectedValues(
                          filters?.categoryFields as FieldFilter[],
                          item.field.id,
                        ).includes(option.value),
                        () => handleFieldSelect(item.field, option.value),
                        option.icon,
                      ),
                    )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  monogram: {
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    minWidth: "46%",
    flexGrow: 1,
  },
  card: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 16,
    borderWidth: 1,
    width: "47%",
    flexGrow: 1,
  },
});

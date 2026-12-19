import { SelectableListSheet } from "@/components/bottom-sheet/SelectableBottomSheet";
import SheetRadioOptionItem from "@/components/bottom-sheet/SheetRadioOptionItem";
import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import IconButton from "@/components/ui/IconButton";
import PlaceholderField from "@/components/ui/PlaceholderField";
import PrimaryButton from "@/components/ui/PrimaryButton";
import RangeInput from "@/components/ui/RangeInput";
import SearchableSelectModal from "@/components/ui/SearchableSelectModal";
import { TextButton } from "@/components/ui/TextButton";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { useCategory } from "@/hooks/useCategories";
import { useCategoryFields } from "@/hooks/useCategoryFields";
import { useCityById } from "@/hooks/useLocations";
import { useSearchFilters } from "@/hooks/useSearchFilters";
import { useTheme } from "@/hooks/useTheme";
import {
  AdCondition,
  AdSearchParams,
  CategoryField,
  CategoryFieldType,
} from "@/types";
import { Feather } from "@expo/vector-icons";
import BottomSheet from "@gorhom/bottom-sheet";
import { router, Stack } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const conditionOptions = [
  { id: AdCondition.NEW, name: "New", value: AdCondition.NEW },
  { id: AdCondition.LIKE_NEW, name: "Like New", value: AdCondition.LIKE_NEW },
  { id: AdCondition.GOOD, name: "Good", value: AdCondition.GOOD },
  { id: AdCondition.FAIR, name: "Fair", value: AdCondition.FAIR },
  { id: AdCondition.POOR, name: "Poor", value: AdCondition.POOR },
];

const sortOptions = [
  { id: "relevance-desc", name: "Best Match", value: "relevance-desc" },
  { id: "createdAt-desc", name: "Newest First", value: "createdAt-desc" },
  { id: "createdAt-asc", name: "Oldest First", value: "createdAt-asc" },
  { id: "price-asc", name: "Price: Low to High", value: "price-asc" },
  { id: "price-desc", name: "Price: High to Low", value: "price-desc" },
  { id: "views-desc", name: "Most Popular", value: "views-desc" },
  { id: "title-asc", name: "Title: A to Z", value: "title-asc" },
  { id: "title-desc", name: "Title: Z to A", value: "title-desc" },
];

export default function FiltersScreen() {
  const { colors, spacing, radius, icons } = useTheme();
  const insets = useSafeAreaInsets();
  const conditionSheetRef = useRef<BottomSheet>(null);
  const sortSheetRef = useRef<BottomSheet>(null);

  const {
    filters,
    categoryId,
    cityId,
    activeFiltersCount,
    setConditions,
    setCategoryId,
    setCityId,
    setFilters,
    clearFilterOptions,
  } = useSearchFilters();

  // Fetch category name if categoryId exists
  const { data: category } = useCategory(categoryId || "");

  // Get selected city from location selection
  const { data: selectedCity } = useCityById(cityId!);

  // Fetch category fields for dynamic filtering
  const { data: categoryFields, isLoading: loadingFields } = useCategoryFields(
    categoryId || ""
  );

  // Local state for conditions (array for multiple selection)
  const [selectedCondition, setSelectedCondition] = useState(
    filters?.conditions || []
  );
  // Local state for price range
  // Empty means "no limit". A default of 0 showed as a value and counted as
  // an active filter.
  const [priceRange, setPriceRangeLocal] = useState<{
    low?: number;
    high?: number;
  }>({
    low: filters?.priceMin || undefined,
    high: filters?.priceMax || undefined,
  });
  const [rangeLimits, setRangeLimits] = useState({ min: 0, max: 100000 });

  // Local state for sort. With search words the default is best match.
  const defaultSort = filters?.query ? "relevance-desc" : "createdAt-desc";
  const savedSort = `${filters?.sortBy}-${filters?.sortOrder || "desc"}`;
  const [selectedSort, setSelectedSort] = useState(
    sortOptions.some((option) => option.value === savedSort)
      ? savedSort
      : defaultSort
  );

  // Local state for dynamic field values
  const [dynamicFieldValues, setDynamicFieldValues] = useState<
    Record<string, string | string[]>
  >({});

  // State for select modals
  const [selectModalVisible, setSelectModalVisible] = useState<{
    [key: string]: boolean;
  }>({});

  console.log("Current filters in FiltersScreen:", filters);
  // Initialize dynamic field values from filters on mount
  useEffect(() => {
    if (filters?.categoryFields) {
      const fieldValuesMap: Record<string, string | string[]> = {};
      filters.categoryFields.forEach((fv) => {
        fieldValuesMap[`field_${fv.categoryFieldId}`] = fv.value;
      });
      setDynamicFieldValues(fieldValuesMap);
    }
  }, []); // Run only on mount

  // Reset dynamic fields when category changes
  useEffect(() => {
    if (categoryId && categoryFields) {
      // Initialize field values from filters if they match current category
      const fieldValuesMap: Record<string, string | string[]> = {};
      if (filters?.categoryFields) {
        filters.categoryFields.forEach((fv) => {
          const fieldExists = categoryFields.find(
            (f) => f.id === fv.categoryFieldId
          );
          if (fieldExists) {
            fieldValuesMap[`field_${fv.categoryFieldId}`] = fv.value;
          }
        });
      }
      setDynamicFieldValues(fieldValuesMap);
    }
  }, [categoryId, categoryFields, filters?.categoryFields]);

  const handleOpenCategory = () => {
    router.push({
      pathname: "/categories",
      params: { source: "filters" },
    });
  };

  const handleOpenLocation = () => {
    router.push({
      pathname: "/locations/regions",
      params: { source: "filters" },
    });
  };

  const handleFieldValueChange = (
    fieldId: string,
    value: string | string[]
  ) => {
    setDynamicFieldValues((prev) => ({
      ...prev,
      [`field_${fieldId}`]: value,
    }));
  };

  const handleApplyFilters = () => {
    console.log("Applying filters...");

    // Prepare sorting values
    const [sortBy, sortOrder] = selectedSort.split("-");

    // Prepare all filter updates in one object
    const filterUpdates: Partial<AdSearchParams> = {
      conditions: selectedCondition.length > 0 ? selectedCondition : undefined,
      priceMin: priceRange.low,
      priceMax: priceRange.high,
      sortBy,
      sortOrder: sortOrder as "asc" | "desc",
      categoryFields:
        categoryFields && categoryFields.length > 0
          ? categoryFields
              .map((field) => ({
                categoryFieldId: field.id,
                value: dynamicFieldValues[`field_${field.id}`],
              }))
              .filter((fv) => {
                if (fv.value === undefined) return false;
                if (Array.isArray(fv.value)) return fv.value.length > 0;
                return fv.value.trim() !== "";
              })
          : undefined,
    };

    // Apply all filters at once
    setFilters(filterUpdates);
    // Navigate back to results
    router.dismiss();
  };

  const handleResetFilters = () => {
    clearFilterOptions();
    setSelectedCondition([]);
    setPriceRangeLocal({ low: undefined, high: undefined });
    setSelectedSort(defaultSort);
    setDynamicFieldValues({});
  };

  const renderDynamicFilterField = (field: CategoryField) => {
    const fieldKey = `field_${field.id}`;
    const rawValue = dynamicFieldValues[fieldKey];
    const fieldValue = typeof rawValue === "string" ? rawValue : "";
    const checkboxValues = Array.isArray(rawValue)
      ? rawValue
      : typeof rawValue === "string" && rawValue
        ? rawValue.split(",")
        : [];

    switch (field.type) {
      case CategoryFieldType.NUMBER:
        // Parse min and max values from stored format "min-max" or just single value
        const numberValues = fieldValue ? fieldValue.split("-") : ["", ""];
        const minVal = numberValues[0] || "";
        const maxVal = numberValues[1] || "";

        return (
          <RangeInput
            key={field.id}
            label={field.label}
            minValue={minVal}
            maxValue={maxVal}
            min={field.validation?.min || 0}
            max={field.validation?.max || 100000}
            onMinChange={(value) => {
              const newValue = `${value}-${maxVal}`;
              handleFieldValueChange(field.id, newValue);
            }}
            onMaxChange={(value) => {
              const newValue = `${minVal}-${value}`;
              handleFieldValueChange(field.id, newValue);
            }}
            minPlaceholder={`Min ${field.label.toLowerCase()}`}
            maxPlaceholder={`Max ${field.label.toLowerCase()}`}
            style={{ marginBottom: spacing.lg }}
          />
        );
      case CategoryFieldType.SELECT:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label}
              placeholder={`Select ${field.label.toLowerCase()}`}
              value={
                field.options?.find((opt: any) => opt.value === fieldValue)
                  ?.label || ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={fieldValue}
              onSelect={(value) => {
                handleFieldValueChange(field.id, value.toString());
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }));
              }}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.RADIO:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label}
              placeholder={`Select ${field.label.toLowerCase()}`}
              value={
                field.options?.find((opt: any) => opt.value === fieldValue)
                  ?.label || ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={fieldValue}
              onSelect={(value) => {
                handleFieldValueChange(field.id, value.toString());
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }));
              }}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.CHECKBOX:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label}
              placeholder={`Select ${field.label.toLowerCase()}`}
              value={
                checkboxValues.length > 0
                  ? `${checkboxValues.length} selected`
                  : ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={checkboxValues}
              onSelect={(value) => {
                const selectedValues = (
                  Array.isArray(value) ? value : [value]
                ).map(String);
                handleFieldValueChange(field.id, selectedValues);
              }}
              multiple={true}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.BOOLEAN:
        return (
          <ToggleSwitch
            key={field.id}
            label={field.label}
            value={fieldValue === "true"}
            onValueChange={(val) =>
              handleFieldValueChange(field.id, val ? "true" : "false")
            }
            style={{ marginBottom: spacing.md }}
          />
        );

      default:
        return null;
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          flexGrow: 1,
          padding: spacing.md,
        }}
      >
        {/* Category Filter */}
        <AppView style={{ marginBottom: spacing.lg }}>
          <PlaceholderField
            onPress={handleOpenCategory}
            placeholder="Select a category"
            label="Category"
            rightLabel={categoryId ? "Reset" : undefined}
            onrightLablePress={() => setCategoryId(undefined)}
            inputStyle={{
              backgroundColor: colors.selectBg,
              paddingRight: spacing.sm,
            }}
            value={category?.name || ""}
            rightIcon={
              <IconButton
                onPress={handleOpenCategory}
                style={{
                  backgroundColor: colors.iconLightGray,
                  borderRadius: radius.sm,
                }}
                icon={
                  <Feather
                    name="chevron-down"
                    size={icons.sm}
                    color={colors.iconGray}
                  />
                }
              />
            }
          />
        </AppView>
        {/* Location Filter */}
        <AppView style={{ marginBottom: spacing.lg }}>
          <PlaceholderField
            onPress={handleOpenLocation}
            placeholder="Select a location"
            label="Location"
            rightLabel={selectedCity ? "Reset" : undefined}
            onrightLablePress={() => setCityId(undefined)}
            inputStyle={{
              backgroundColor: colors.selectBg,
              paddingRight: spacing.sm,
            }}
            value={selectedCity?.name || ""}
            rightIcon={
              <IconButton
                onPress={handleOpenLocation}
                style={{
                  backgroundColor: colors.iconLightGray,
                  borderRadius: radius.sm,
                }}
                icon={
                  <Feather
                    name="map-pin"
                    size={icons.sm}
                    color={colors.iconGray}
                  />
                }
              />
            }
          />
        </AppView>

        {/* Price Range */}
        <AppView style={{ marginBottom: spacing.lg }}>
          <RangeInput
            label="Price Range"
            max={rangeLimits.max}
            min={rangeLimits.min}
            minValue={priceRange.low?.toString()}
            maxValue={priceRange?.high?.toString()}
            onMinChange={(value) => {
              setPriceRangeLocal((prev) => ({
                ...prev,
                low: Number(value) || undefined,
              }));
            }}
            onMaxBlur={() => {
              if (
                priceRange.high &&
                priceRange.low !== undefined &&
                priceRange.high < priceRange.low
              ) {
                setPriceRangeLocal((prev) => ({
                  ...prev,
                  high: prev.low,
                }));
              }
              if (priceRange.high && priceRange.high > 100000) {
                setRangeLimits((prev) => ({
                  ...prev,
                  max: priceRange?.high || 0 + 10000,
                }));
              } else if (priceRange.high || 0 < 100000) {
                setRangeLimits((prev) => ({
                  ...prev,
                  max: 100000,
                }));
              }
            }}
            onMaxChange={(value) => {
              setPriceRangeLocal((prev) => ({
                ...prev,
                high: Number(value) || undefined,
              }));
            }}
          />
        </AppView>

        {/* Condition Filter */}
        <AppView style={{ marginBottom: spacing.lg }}>
          <PlaceholderField
            label="Condition"
            placeholder="Select condition"
            rightLabel={selectedCondition.length > 0 ? "Reset" : undefined}
            onrightLablePress={() => setConditions([])}
            value={
              conditionOptions.find(
                (option) => option.value === selectedCondition?.[0]
              )?.name || ""
            }
            onPress={() => {
              conditionSheetRef.current?.expand();
            }}
            rightIcon={
              <IconButton
                onPress={() => {
                  conditionSheetRef.current?.expand();
                }}
                style={{
                  backgroundColor: colors.iconLightGray,
                  borderRadius: radius.sm,
                }}
                icon={
                  <Feather
                    name="chevron-down"
                    size={icons.sm}
                    color={colors.iconGray}
                  />
                }
              />
            }
          />
        </AppView>

        {/* Dynamic Category Fields */}
        {categoryId && categoryFields && categoryFields.length > 0 && (
          <AppView style={{ marginBottom: spacing.lg }}>
            {loadingFields ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              categoryFields.map((field) => renderDynamicFilterField(field))
            )}
          </AppView>
        )}

        {/* Sort By */}
        <AppView style={{ marginBottom: spacing.lg }}>
          <PlaceholderField
            onPress={() => sortSheetRef.current?.expand()}
            placeholder="Select sort order"
            label="Sort By"
            inputStyle={{
              backgroundColor: colors.selectBg,
              paddingRight: spacing.sm,
            }}
            value={
              sortOptions.find((opt) => opt.value === selectedSort)?.name || ""
            }
            rightIcon={
              <IconButton
                onPress={() => sortSheetRef.current?.expand()}
                style={{
                  backgroundColor: colors.iconLightGray,
                  borderRadius: radius.sm,
                }}
                icon={
                  <Feather
                    name="chevron-down"
                    size={icons.sm}
                    color={colors.iconGray}
                  />
                }
              />
            }
          />
        </AppView>

        {/* Active Filters Count */}
        {activeFiltersCount > 0 && (
          <AppView
            style={{
              padding: spacing.md,
              backgroundColor: colors.primaryLight,
              borderRadius: radius.md,
              marginBottom: spacing.lg,
            }}
          >
            <AppText variant="sm" style={{ color: colors.primary }}>
              {activeFiltersCount} active filter
              {activeFiltersCount > 1 ? "s" : ""}
            </AppText>
          </AppView>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <AppView
        style={{
          padding: spacing.md,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          gap: spacing.sm,
          paddingBottom: insets.bottom,
        }}
      >
        <PrimaryButton
          title="Apply Filters"
          onPress={handleApplyFilters}
          style={{ marginBottom: spacing.xs }}
        />
        <TextButton
          title="Reset All Filters"
          onPress={handleResetFilters}
          titleStyle={{ color: colors.blue, fontWeight: "600" }}
        />
      </AppView>

      {/* Bottom Sheets */}
      <SelectableListSheet
        ref={conditionSheetRef}
        title="Condition"
        snapPoints={["50%"]}
        data={conditionOptions}
        onDone={() => {
          conditionSheetRef.current?.close();
        }}
        renderItem={({ item, index }) => (
          <SheetRadioOptionItem
            item={item}
            selected={selectedCondition.includes(item.value)}
            onPress={() => {
              setSelectedCondition([item.value]);
              conditionSheetRef.current?.close();
            }}
          />
        )}
      />
      <SelectableListSheet
        ref={sortSheetRef}
        title="Sort By"
        snapPoints={["50%"]}
        data={sortOptions}
        onDone={() => {
          sortSheetRef.current?.close();
        }}
        renderItem={({ item, index }) => (
          <SheetRadioOptionItem
            item={item}
            selected={selectedSort === item.value}
            onPress={() => {
              setSelectedSort(item.value);
              sortSheetRef.current?.close();
            }}
          />
        )}
      />
    </>
  );
}

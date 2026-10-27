import AppText from "@/components/ui/AppText";
import { useTheme } from "@/contexts/ThemeContext";
import { resolveEffectiveFormConfig } from "@/lib/categoryFormConfig";
import { Ad, AdFieldValue, CategoryFieldType } from "@/types";
import { Image } from "expo-image";
import React, { useMemo } from "react";
import { View } from "react-native";
import AppView from "../ui/AppView";
import { Pill } from "../ui/Pill";
import { SignleAttributeCard } from "./SingleAttributeCard";

function mapAttributes(fieldValues: AdFieldValue[]) {
  const singles: { label: string; value: string }[] = [];
  const lists: { label: string; values: string[] }[] = [];
  const imageFields: { label: string; url: string }[] = [];

  for (const fv of fieldValues || []) {
    const field = fv.categoryField;
    if (!field) continue;

    const val = fv.value;
    if (!val) continue;

    if (field.type === CategoryFieldType.IMAGE) {
      imageFields.push({
        label: field.label || field.name,
        url: String(val),
      });
      continue;
    }

    // Handle CHECKBOX fields
    if (field.type === CategoryFieldType.CHECKBOX) {
      try {
        const parsedValues =
          typeof val === "string" && val.startsWith("[")
            ? JSON.parse(val)
            : typeof val === "string"
              ? val.split(",")
              : val;
        if (Array.isArray(parsedValues)) {
          lists.push({
            label: field.label,
            values:
              field.options
                ?.filter((opt) => parsedValues.includes(opt.value))
                .map((opt) => opt.label) || parsedValues.map(String),
          });
        }
      } catch {
        singles.push({
          label: field.label || field.name,
          value:
            field.options?.find((opt) => opt.value === val)?.label ||
            String(val),
        });
      }
    } else {
      singles.push({
        label: field.label || field.name,
        value:
          field.options?.find((opt) => opt.value === val)?.label || String(val),
      });
    }
  }
  return { singles, lists, imageFields };
}

export default function ProductAttributesSection({ ad }: { ad?: Ad }) {
  const { spacing, colors, radius } = useTheme();
  const formConfig = useMemo(
    () => resolveEffectiveFormConfig(ad?.category),
    [ad?.category]
  );

  const { singles, lists, imageFields } = useMemo(() => {
    const mapped = mapAttributes(ad?.fieldValues || []);
    const nextSingles = [...mapped.singles];
    if (ad?.condition && !formConfig.hideCondition) {
      nextSingles.unshift({ label: "Condition", value: ad.condition });
    }
    return {
      singles: nextSingles,
      lists: mapped.lists,
      imageFields: mapped.imageFields,
    };
  }, [ad?.fieldValues, ad?.condition, formConfig.hideCondition]);

  return (
    <AppView style={{ paddingHorizontal: spacing.md }}>
      {/* Dedicated Category Image Fields (e.g., Photo of the Deceased, Funeral Poster / Obituary Image) */}
      {imageFields.length > 0 && (
        <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
          {imageFields.map((imgField, idx) => (
            <View
              key={`img-field-${idx}`}
              style={{
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                overflow: "hidden",
                backgroundColor: colors.background,
              }}
            >
              <Image
                source={{ uri: imgField.url }}
                style={{ width: "100%", height: 220 }}
                contentFit="cover"
              />
              <View style={{ padding: spacing.sm }}>
                <AppText variant="sm" style={{ fontWeight: "700" }}>
                  {imgField.label}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* singles grid */}
      <View style={{ gap: spacing.sm }}>
        {singles.length > 0 &&
          Array.from(
            { length: Math.ceil(singles.length / 2) },
            (_, rowIndex) => (
              <View
                key={`row-${rowIndex}`}
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  minWidth: 0,
                }}
              >
                {singles
                  .slice(rowIndex * 2, rowIndex * 2 + 2)
                  .map((item, colIndex) => (
                    <View
                      key={`single-${rowIndex}-${colIndex}`}
                      style={{ flex: 1, flexShrink: 1, minWidth: 0 }}
                    >
                      <SignleAttributeCard item={item} />
                    </View>
                  ))}
              </View>
            )
          )}
      </View>
      {/* lists vertical */}
      {lists.map((l, idx) => (
        <View
          key={idx}
          style={{
            marginBottom: spacing.sm,
            marginTop: idx === 0 ? spacing.lg : 0,
          }}
        >
          <AppText variant="md" style={{ marginBottom: 8, fontWeight: "bold" }}>
            {l.label}
          </AppText>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: spacing.sm,
            }}
          >
            {l.values.map((item, i) => (
              <Pill key={`${idx}-${i}`} item={item} />
            ))}
          </View>
        </View>
      ))}
    </AppView>
  );
}

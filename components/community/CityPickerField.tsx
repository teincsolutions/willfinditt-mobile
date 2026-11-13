import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import SearchableSelectModal from "@/components/ui/SearchableSelectModal";
import { useTheme } from "@/hooks/useTheme";
import {
  useCitiesByState,
  useCountries,
  useStatesByCountry,
} from "@/hooks/useLocations";
import type { CityRef } from "@/types/community";

/** Region -> city picker using the existing searchable modal. */
export function CityPickerField({
  value,
  onChange,
  label = "City / town (optional)",
  variant = "default",
}: {
  value: CityRef | null;
  onChange: (city: CityRef | null) => void;
  label?: string;
  variant?: "default" | "card" | "compact";
}) {
  const { colors } = useTheme();
  const { data: countries } = useCountries();
  const country =
    countries?.find((c) => c.name.toLowerCase() === "ghana") ?? countries?.[0];
  const [stateId, setStateId] = useState("");
  // Keep these separate: SearchableSelectModal calls onSelect then onClose,
  // so a shared "step" state had the region close immediately after opening
  // the city picker.
  const [regionOpen, setRegionOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const { data: states, isLoading: statesLoading } = useStatesByCountry(
    country?.id ?? ""
  );
  const { data: cities, isLoading: citiesLoading } =
    useCitiesByState(stateId);

  return (
    <View
      style={{
        marginBottom: variant === "compact" ? 0 : variant === "card" ? 12 : 16,
      }}
    >
      {variant === "compact" ? (
        <Pressable
          onPress={() => setRegionOpen(true)}
          style={[
            styles.compact,
            { borderColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          <MaterialCommunityIcons
            name="map-marker-outline"
            size={15}
            color={colors.primary}
          />
          <Text
            numberOfLines={1}
            style={[
              styles.compactText,
              { color: value ? colors.text : colors.textGray },
            ]}
          >
            {value?.name ?? "All cities"}
          </Text>
          {value ? (
            <Pressable
              hitSlop={8}
              onPress={(event) => {
                event.stopPropagation();
                onChange(null);
              }}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={17}
                color={colors.textLightGray}
              />
            </Pressable>
          ) : (
            <MaterialCommunityIcons
              name="chevron-down"
              size={16}
              color={colors.textGray}
            />
          )}
        </Pressable>
      ) : variant === "card" ? (
        <Pressable
          onPress={() => setRegionOpen(true)}
          style={[
            styles.card,
            { borderColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
            <MaterialCommunityIcons
              name="map-marker-outline"
              size={21}
              color={colors.primary}
            />
          </View>
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{label}</Text>
            <Text style={[styles.cardSub, { color: colors.textGray }]}>
              {value?.name ?? "Choose region, then city"}
            </Text>
          </View>
          {value ? (
            <Pressable
              hitSlop={10}
              onPress={(event) => {
                event.stopPropagation();
                onChange(null);
              }}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={20}
                color={colors.textLightGray}
              />
            </Pressable>
          ) : (
            <MaterialCommunityIcons
              name="chevron-down"
              size={22}
              color={colors.textGray}
            />
          )}
        </Pressable>
      ) : (
        <>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => setRegionOpen(true)}
              style={[
                styles.field,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.inputBg,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                },
              ]}
            >
              <Text
                style={{
                  flex: 1,
                  color: value ? colors.text : colors.placeholder,
                }}
              >
                {value?.name ?? "Choose region, then city"}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={colors.textGray}
              />
            </Pressable>
            {value && (
              <Text
                style={{ color: colors.primary, fontWeight: "700" }}
                onPress={() => onChange(null)}
              >
                Clear
              </Text>
            )}
          </View>
        </>
      )}

      <SearchableSelectModal
        visible={regionOpen}
        title="Region"
        options={(states ?? []).map((s) => ({ label: s.name, value: s.id }))}
        value={stateId}
        emptyMessage={statesLoading ? "Loading regions…" : "No regions found"}
        onClose={() => setRegionOpen(false)}
        onSelect={(v) => {
          setStateId(String(v));
          // These are independent modals, so the city picker stays open even
          // though SearchableSelectModal closes the region one right after.
          // Wait for the region modal to dismiss; iOS can drop a second modal
          // if it is presented while the first is still animating away.
          setRegionOpen(false);
          setTimeout(() => setCityOpen(true), 300);
        }}
      />
      <SearchableSelectModal
        visible={cityOpen}
        title="City / town"
        options={(cities ?? []).map((c) => ({ label: c.name, value: c.id }))}
        value={value?.id}
        emptyMessage={citiesLoading ? "Loading cities…" : "No cities found"}
        onClose={() => setCityOpen(false)}
        onSelect={(v) => {
          const city = cities?.find((c) => c.id === String(v));
          if (city) onChange({ id: city.id, name: city.name });
          setCityOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  field: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  cardSub: { fontSize: 13, marginTop: 2 },
  compact: {
    flexShrink: 1,
    minHeight: 32,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
  },
  compactText: {
    flexShrink: 1,
    fontSize: 11.5,
    fontWeight: "700",
    maxWidth: 100,
  },
});

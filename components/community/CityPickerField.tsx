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
}: {
  value: CityRef | null;
  onChange: (city: CityRef | null) => void;
  label?: string;
}) {
  const { colors } = useTheme();
  const { data: countries } = useCountries();
  const country =
    countries?.find((c) => c.name.toLowerCase() === "ghana") ?? countries?.[0];
  const [stateId, setStateId] = useState("");
  const [step, setStep] = useState<"none" | "region" | "city">("none");
  const { data: states } = useStatesByCountry(country?.id ?? "");
  const { data: cities } = useCitiesByState(stateId);

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => setStep("region")}
          style={[styles.field, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
        >
          <Text style={{ color: value ? colors.text : colors.placeholder }}>
            {value?.name ?? "Choose region, then city"}
          </Text>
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

      <SearchableSelectModal
        visible={step === "region"}
        title="Region"
        options={(states ?? []).map((s) => ({ label: s.name, value: s.id }))}
        value={stateId}
        onClose={() => setStep("none")}
        onSelect={(v) => {
          setStateId(String(v));
          setStep("city");
        }}
      />
      <SearchableSelectModal
        visible={step === "city"}
        title="City / town"
        options={(cities ?? []).map((c) => ({ label: c.name, value: c.id }))}
        value={value?.id}
        onClose={() => setStep("none")}
        onSelect={(v) => {
          const city = cities?.find((c) => c.id === String(v));
          if (city) onChange({ id: city.id, name: city.name });
          setStep("none");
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
});

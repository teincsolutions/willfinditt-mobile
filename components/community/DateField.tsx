import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { format } from "date-fns";
import { useTheme } from "@/hooks/useTheme";
import { styles } from "./FormField";

/**
 * Optional date field. Unlike components/ui/DatePicker it allows future
 * dates (funeral dates). Uses the date picker already in the app (OTA-safe).
 */
export function DateField({
  label,
  value,
  onChange,
  maximumDate,
  minimumDate,
  clearable = true,
}: {
  label: string;
  value: Date | null;
  onChange: (d: Date | null) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  /** Show "Clear" (off for required dates). */
  clearable?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable
          onPress={() => setOpen(true)}
          style={[
            styles.input,
            { flex: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
        >
          <Text style={{ color: value ? colors.text : colors.placeholder, fontSize: 15 }}>
            {value ? format(value, "EEE d MMM yyyy") : "Choose a date"}
          </Text>
        </Pressable>
        {value && clearable && (
          <Text
            style={{ color: colors.primary, fontWeight: "700" }}
            onPress={() => onChange(null)}
          >
            Clear
          </Text>
        )}
      </View>
      {open && (
        <DateTimePicker
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          value={value ?? new Date()}
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onChange={(event, selected) => {
            setOpen(Platform.OS === "ios");
            if (event.type === "set" && selected) onChange(selected);
            if (event.type === "dismissed") setOpen(false);
          }}
        />
      )}
      {open && Platform.OS === "ios" && (
        <Text
          style={{ color: colors.primary, fontWeight: "700", textAlign: "right" }}
          onPress={() => setOpen(false)}
        >
          Done
        </Text>
      )}
    </View>
  );
}

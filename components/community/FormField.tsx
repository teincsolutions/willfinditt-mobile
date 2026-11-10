import { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { useTheme } from "@/hooks/useTheme";

export function FormField({
  label,
  hint,
  multiline,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[
          styles.input,
          {
            borderColor: colors.border,
            backgroundColor: colors.inputBg,
            color: colors.text,
            minHeight: multiline ? 120 : undefined,
          },
        ]}
        {...props}
      />
      {hint && <Text style={[styles.hint, { color: colors.textGray }]}>{hint}</Text>}
    </View>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <Text style={[styles.label, { color: colors.text }]}>{children}</Text>;
}

/** Row of selectable chips (types, kinds, visibility). */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[
              styles.chip,
              {
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primaryLight : colors.background,
              },
            ]}
          >
            <Text
              style={{
                color: active ? colors.primary : colors.text,
                fontWeight: active ? "700" : "500",
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SubmitButton({
  label,
  busy,
  onPress,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      disabled={busy}
      onPress={onPress}
      style={[styles.submit, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}
    >
      <Text style={styles.submitText}>{busy ? "Saving…" : label}</Text>
    </Pressable>
  );
}

/** "2026-12-05" + "09:30" -> ISO, or undefined. */
export function combineDateTime(date: Date | null, time: string): string | undefined {
  if (!date) return undefined;
  const d = new Date(date);
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (m) d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  else d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

export const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6 },
  hint: { fontSize: 12, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  submit: {
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 32,
  },
  submitText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});

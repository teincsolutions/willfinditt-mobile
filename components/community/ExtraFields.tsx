import { format } from "date-fns";
import { Text, View } from "react-native";
import { DateField } from "@/components/community/DateField";
import {
  ChoiceChips,
  FieldLabel,
  FormField,
} from "@/components/community/FormField";
import { useTheme } from "@/hooks/useTheme";
import type { ExtraDetail, ExtraField } from "@/types/community";

/** Answers while typing, by field key. Yes/no is "true" / "false". */
export type ExtraValues = Record<string, string>;

/** The owner's saved answers, ready to edit. */
export const toExtraValues = (details?: ExtraDetail[] | null): ExtraValues =>
  Object.fromEntries((details ?? []).map((d) => [d.key, String(d.value)]));

/**
 * What to send. Undefined when this type has no extra fields, which also
 * keeps the form working with an API that does not know them.
 */
export function extraPayload(
  fields: ExtraField[] | undefined,
  values: ExtraValues
): ExtraValues | undefined {
  if (!fields?.length) return undefined;
  return Object.fromEntries(
    fields.map((f) => [f.key, usable(f, values[f.key])]).filter(([, v]) => v)
  );
}

/** Drops an answer that is no longer one of the choices. */
function usable(field: ExtraField, value = "") {
  if (field.type === "SELECT" && !field.options.includes(value)) return "";
  if (field.type === "YES_NO" && !["true", "false"].includes(value)) return "";
  return value.trim() ? value : "";
}

/** A plain date; the time keeps it on that day in every time zone. */
const toDate = (value: string) => new Date(`${value}T00:00:00`);

/** Inputs for the fields an admin added to this type. */
export function ExtraFieldInputs({
  fields,
  values,
  onChange,
}: {
  fields?: ExtraField[];
  values: ExtraValues;
  onChange: (values: ExtraValues) => void;
}) {
  return (fields ?? []).map((field) => {
    const label = field.required ? field.label : `${field.label} (optional)`;
    const value = values[field.key] ?? "";
    const set = (next: string) => onChange({ ...values, [field.key]: next });

    if (field.type === "SELECT" || field.type === "YES_NO") {
      const options =
        field.type === "YES_NO"
          ? [
              { value: "true", label: "Yes" },
              { value: "false", label: "No" },
            ]
          : field.options.map((o) => ({ value: o, label: o }));
      return (
        <View key={field.key}>
          <FieldLabel>{label}</FieldLabel>
          {/* Tapping the chosen chip again clears it. */}
          <ChoiceChips
            options={options}
            value={value}
            onChange={(next) => set(next === value ? "" : next)}
          />
        </View>
      );
    }
    if (field.type === "DATE") {
      return (
        <DateField
          key={field.key}
          label={label}
          value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? toDate(value) : null}
          onChange={(date) => set(date ? format(date, "yyyy-MM-dd") : "")}
        />
      );
    }
    return (
      <FormField
        key={field.key}
        label={label}
        value={value}
        onChangeText={set}
        maxLength={200}
        keyboardType={field.type === "NUMBER" ? "numbers-and-punctuation" : "default"}
      />
    );
  });
}

function displayValue({ type, value }: ExtraDetail) {
  if (type === "YES_NO") return value ? "Yes" : "No";
  if (type === "DATE") return format(toDate(String(value)), "d MMMM yyyy");
  return typeof value === "number" ? value.toLocaleString() : value;
}

/** The answers on a post screen. */
export function ExtraDetailsList({ details }: { details?: ExtraDetail[] | null }) {
  const { colors } = useTheme();
  if (!details?.length) return null;
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        padding: 12,
        gap: 10,
        marginBottom: 16,
      }}
    >
      {details.map((detail) => (
        <View key={detail.key}>
          <Text style={{ color: colors.textGray, fontSize: 12 }}>{detail.label}</Text>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600", marginTop: 2 }}>
            {displayValue(detail)}
          </Text>
        </View>
      ))}
    </View>
  );
}

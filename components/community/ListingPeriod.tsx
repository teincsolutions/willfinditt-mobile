import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { addDays, format } from "date-fns";
import { toast } from "sonner-native";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage } from "@/services/communityService";
import type { ListingPeriodInput, ListingRules } from "@/types/community";
import { DateField } from "./DateField";
import { ChoiceChips, FieldLabel, SubmitButton } from "./FormField";

/** Used until form-config has loaded (same as the server defaults). */
export const DEFAULT_LISTING: ListingRules = {
  choices: [7, 14, 30, 60, 90],
  defaultDays: 30,
  minDays: 7,
  maxDays: 90,
  purgeAfterDays: 30,
};

const CUSTOM = "custom";

/** End of the chosen day, local time. */
const endOfDay = (d: Date) => {
  const e = new Date(d);
  e.setHours(23, 59, 0, 0);
  return e;
};

export function listingEnd(value: ListingPeriodInput, rules: ListingRules) {
  if (value.listUntil) return new Date(value.listUntil);
  return addDays(new Date(), value.listingDays ?? rules.defaultDays);
}

/** "Expires on …" or "Ended on …" for a post. */
export function expiryText(expiresAt: string) {
  const end = new Date(expiresAt);
  return `${end.getTime() <= Date.now() ? "Ended" : "Expires"} on ${format(
    end,
    "d MMM yyyy"
  )}`;
}

/**
 * How long a post stays listed: 7 / 14 / 30 / 60 / 90 days, or a date
 * between the minimum and maximum (from form-config).
 */
export function ListingPeriodPicker({
  value,
  onChange,
  rules = DEFAULT_LISTING,
}: {
  value: ListingPeriodInput;
  onChange: (value: ListingPeriodInput) => void;
  rules?: ListingRules;
}) {
  const { colors } = useTheme();
  const min = addDays(new Date(), rules.minDays);
  const max = addDays(new Date(), rules.maxDays);
  const selected = value.listUntil
    ? CUSTOM
    : String(value.listingDays ?? rules.defaultDays);

  return (
    <View style={{ marginBottom: 16 }}>
      <FieldLabel>How long should it stay up?</FieldLabel>
      <ChoiceChips
        options={[
          ...rules.choices.map((d) => ({ value: String(d), label: `${d} days` })),
          { value: CUSTOM, label: "Pick a date" },
        ]}
        value={selected}
        onChange={(v) =>
          onChange(
            v === CUSTOM
              ? { listUntil: endOfDay(min).toISOString() }
              : { listingDays: Number(v) }
          )
        }
      />
      {value.listUntil && (
        <DateField
          label="List until"
          value={new Date(value.listUntil)}
          minimumDate={min}
          maximumDate={max}
          clearable={false}
          onChange={(d) => d && onChange({ listUntil: endOfDay(d).toISOString() })}
        />
      )}
      <Text style={{ color: colors.textGray, fontSize: 13 }}>
        Expires on {format(listingEnd(value, rules), "EEEE d MMMM yyyy")}. You
        can renew it later.
      </Text>
    </View>
  );
}

/** Renew and Delete for the owner's list. */
export function ListingActions({
  rules = DEFAULT_LISTING,
  canRenew,
  onRenew,
  onDelete,
}: {
  rules?: ListingRules;
  canRenew: boolean;
  onRenew: (value: ListingPeriodInput) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const [renewing, setRenewing] = useState(false);
  const [value, setValue] = useState<ListingPeriodInput>({
    listingDays: rules.defaultDays,
  });
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, done: string, fail: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      setRenewing(false);
    } catch (error) {
      toast.error(apiErrorMessage(error, fail));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginTop: 8 }}>
      <View style={{ flexDirection: "row", gap: 20 }}>
        {canRenew && (
          <Pressable onPress={() => setRenewing((v) => !v)} hitSlop={8}>
            <Text style={{ color: colors.primary, fontWeight: "700" }}>Renew</Text>
          </Pressable>
        )}
        <Pressable
          disabled={busy}
          hitSlop={8}
          onPress={() =>
            Alert.alert(
              "Delete this post?",
              "The post and its photos will be deleted. This cannot be undone.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () =>
                    void run(onDelete, "Post deleted", "Could not delete the post"),
                },
              ]
            )
          }
        >
          <Text style={{ color: colors.error, fontWeight: "700" }}>
            Delete
          </Text>
        </Pressable>
      </View>
      {renewing && (
        <View style={{ marginTop: 12 }}>
          <ListingPeriodPicker value={value} onChange={setValue} rules={rules} />
          <SubmitButton
            label="Renew"
            busy={busy}
            onPress={() =>
              void run(() => onRenew(value), "Renewed", "Could not renew the post")
            }
          />
        </View>
      )}
    </View>
  );
}

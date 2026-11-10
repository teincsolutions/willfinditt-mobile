import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner-native";
import AdImageUploader from "@/components/ads/AdImageUploader";
import { SectionGate } from "@/components/community/SectionGate";
import { CityPickerField } from "@/components/community/CityPickerField";
import { DateField } from "@/components/community/DateField";
import {
  ChoiceChips,
  FieldLabel,
  FormField,
  SubmitButton,
} from "@/components/community/FormField";
import { promptLogin } from "@/components/community/ContactButtons";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, lostFoundService } from "@/services/communityService";
import { useLostFoundFormConfig } from "@/hooks/useCommunity";
import type { CityRef, LostFoundKind, LostFoundPost } from "@/types/community";

function LostFoundForm({ existing }: { existing: LostFoundPost | null }) {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<LostFoundKind>(existing?.kind ?? "LOST");
  const { data: config } = useLostFoundFormConfig();
  const [category, setCategory] = useState(existing?.category ?? "ITEM");
  const categoryOptions = [
    ...(existing && !config?.categories.some((c) => c.value === existing.category)
      ? [{ value: existing.category, label: existing.categoryLabel ?? existing.category }]
      : []),
    ...(config?.categories ?? []).map((c) => ({ value: c.value, label: c.label })),
  ];
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [place, setPlace] = useState(existing?.place ?? "");
  const [date, setDate] = useState<Date | null>(
    existing?.happenedAt ? new Date(existing.happenedAt) : null
  );
  const [city, setCity] = useState<CityRef | null>(existing?.city ?? null);
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [posterName, setPosterName] = useState(existing?.posterName ?? "");
  const [images, setImages] = useState<string[]>(existing?.images.map((i) => i.url) ?? []);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const input = {
      kind,
      category,
      title: title.trim(),
      body: body.trim(),
      place: place.trim() || undefined,
      happenedAt: date ? date.toISOString() : undefined,
      cityId: city?.id,
      phone: phone.trim() || undefined,
      posterName: posterName.trim() || undefined,
      images,
    };
    try {
      const saved = existing
        ? await lostFoundService.update(existing.id, input)
        : await lostFoundService.create(input);
      queryClient.invalidateQueries({ queryKey: ["community"] });
      toast.success(existing ? "Post updated" : "Posted");
      router.replace({ pathname: "/community/lost-found/[id]", params: { id: saved.id } });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the post"));
      setBusy(false);
    }
  };

  return (
    <View>
      <ChoiceChips
        options={[
          { value: "LOST" as LostFoundKind, label: "I lost something" },
          { value: "FOUND" as LostFoundKind, label: "I found something" },
        ]}
        value={kind}
        onChange={setKind}
      />
      {categoryOptions.length > 1 && (
        <>
          <FieldLabel>What is it?</FieldLabel>
          <ChoiceChips options={categoryOptions} value={category} onChange={setCategory} />
        </>
      )}
      <FormField label="Title" hint="e.g. Black wallet lost at Kaneshie" value={title} onChangeText={setTitle} maxLength={120} />
      <FormField
        label="Details"
        hint={
          kind === "FOUND"
            ? "Keep one detail back so the owner can prove it is theirs."
            : "What it looks like and anything that identifies it."
        }
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={3000}
      />
      <FormField label="Where (optional)" value={place} onChangeText={setPlace} maxLength={200} />
      <DateField label="When (optional)" value={date} onChange={setDate} maximumDate={new Date()} />
      <CityPickerField value={city} onChange={setCity} />
      <FormField label="Phone (optional)" hint="Hidden. Logged-in people tap to see it." value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <FormField label="Name to show (optional)" hint="Defaults to your first name" value={posterName} onChangeText={setPosterName} maxLength={40} />
      <FieldLabel>Photos (optional, up to 6)</FieldLabel>
      <AdImageUploader maxImages={6} initialImages={images} onImagesUploaded={setImages} />
      <SubmitButton label={existing ? "Save changes" : "Post"} busy={busy} onPress={save} />
    </View>
  );
}

function Flow({ readOnly }: { readOnly: boolean }) {
  const { colors } = useTheme();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { isAuthenticated } = useAuth();
  const mine = useQuery({
    queryKey: ["community", "my-lost-found"],
    queryFn: lostFoundService.mine,
    enabled: isAuthenticated && Boolean(edit),
  });

  if (readOnly) return <Text style={{ color: colors.text }}>Posting is paused at the moment.</Text>;
  if (!isAuthenticated) {
    return (
      <Text style={{ color: colors.primary, fontWeight: "700" }} onPress={promptLogin}>
        Log in to post
      </Text>
    );
  }
  if (edit && mine.isLoading) return <ActivityIndicator color={colors.primary} />;
  const existing = edit ? (mine.data?.items.find((p) => p.id === edit) ?? null) : null;
  if (edit && !existing) return <Text style={{ color: colors.text }}>Post not found.</Text>;
  return <LostFoundForm key={existing?.id ?? "new"} existing={existing} />;
}

export default function PostLostFoundScreen() {
  return (
    <SectionGate section="lost_found">
      {({ readOnly }) => (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <Flow readOnly={readOnly} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SectionGate>
  );
}

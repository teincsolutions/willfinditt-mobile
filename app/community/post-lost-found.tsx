import { useEffect, useState } from "react";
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
import { SectionGate } from "@/components/community/SectionGate";
import { CityPickerField } from "@/components/community/CityPickerField";
import { DateField } from "@/components/community/DateField";
import {
  CommunityImagePicker,
  type UploadedImage,
} from "@/components/community/CommunityImagePicker";
import {
  ListingPeriodPicker,
  expiryText,
} from "@/components/community/ListingPeriod";
import {
  ChoiceChips,
  FieldLabel,
  FormField,
  SubmitButton,
} from "@/components/community/FormField";
import {
  ExtraFieldInputs,
  extraPayload,
  toExtraValues,
} from "@/components/community/ExtraFields";
import { promptLogin } from "@/components/community/ContactButtons";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import {
  apiErrorMessage,
  lostFoundService,
  noticesService,
} from "@/services/communityService";
import {
  isOpen,
  useLostFoundFormConfig,
  useMyKey,
  useSection,
} from "@/hooks/useCommunity";
import type {
  CityRef,
  ListingPeriodInput,
  LostFoundFormConfig,
  LostFoundKind,
  LostFoundPost,
} from "@/types/community";

function LostFoundForm({
  existing,
  config,
  profileName,
}: {
  existing: LostFoundPost | null;
  config?: LostFoundFormConfig;
  profileName?: string;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const rules = {
    title: config?.fields.title ?? { required: true, min: 3, max: 120 },
    body: config?.fields.body ?? { required: true, min: 10, max: 3000 },
    place: config?.fields.place ?? { required: false, max: 200 },
    posterName: config?.fields.posterName ?? { required: true, min: 2, max: 40 },
    images: config?.fields.images ?? { required: false, max: 6 },
  };
  const [kind, setKind] = useState<LostFoundKind>(existing?.kind ?? "LOST");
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
  // Older posts may show the neutral name; ask for a real choice on edit.
  const [posterName, setPosterName] = useState(
    existing?.posterName === "Willfinditt user"
      ? ""
      : (existing?.posterName ?? profileName ?? "")
  );
  const usingProfile = Boolean(profileName) && !existing;

  useEffect(() => {
    if (usingProfile && !posterName) setPosterName(profileName ?? "");
  }, [profileName, posterName, usingProfile]);
  const [images, setImages] = useState<UploadedImage[]>(
    (existing?.images ?? [])
      .filter((i): i is typeof i & { assetId: string } => Boolean(i.assetId))
      .map((i) => ({ assetId: i.assetId, url: i.url }))
  );
  const [listing, setListing] = useState<ListingPeriodInput>({
    listingDays: config?.listing.defaultDays ?? 30,
  });
  const [extra, setExtra] = useState(() => toExtraValues(existing?.extraDetails));
  const extraFields = config?.categories.find((c) => c.value === category)?.extraFields;
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!usingProfile && posterName.trim().length < (rules.posterName.min ?? 2)) {
      toast.error("Enter a name to show (a nickname is fine).");
      return;
    }
    setBusy(true);
    const fields = {
      kind,
      category,
      title: title.trim(),
      body: body.trim(),
      // null clears a detail on edit; leaving it out would keep the old one.
      place: place.trim() || null,
      happenedAt: date ? date.toISOString() : null,
      cityId: city?.id ?? null,
      phone: phone.trim() || null,
      posterName: (usingProfile ? profileName : posterName.trim()) ?? "",
      images: images.map((i) => i.assetId),
      extraValues: extraPayload(extraFields, extra),
    };
    try {
      const saved = existing
        ? await lostFoundService.update(existing.id, fields)
        : await lostFoundService.create({ ...fields, ...listing });
      queryClient.invalidateQueries({ queryKey: ["community"] });
      toast.success(existing ? "Post updated" : "Posted");
      router.replace({ pathname: "/community/lost-found/[id]", params: { id: saved.id } });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the post"));
      // An admin may have just changed this category's fields.
      queryClient.invalidateQueries({ queryKey: ["community", "lost-found", "form-config"] });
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
      <FormField
        label="Title"
        hint="e.g. Black wallet lost at Kaneshie"
        value={title}
        onChangeText={setTitle}
        maxLength={rules.title.max}
      />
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
        maxLength={rules.body.max}
      />
      <FormField
        label="Where (optional)"
        value={place}
        onChangeText={setPlace}
        maxLength={rules.place.max}
      />
      <DateField label="When (optional)" value={date} onChange={setDate} maximumDate={new Date()} />
      <CityPickerField value={city} onChange={setCity} />
      <ExtraFieldInputs fields={extraFields} values={extra} onChange={setExtra} />
      <FormField
        label="Phone (optional)"
        hint="Hidden. Logged-in people tap to see it."
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      {usingProfile ? (
        <Text style={{ color: colors.textGray, marginBottom: 16 }}>
          Posting as <Text style={{ color: colors.text, fontWeight: "700" }}>{profileName}</Text>
          {"  "}
          <Text
            style={{ color: colors.primary, fontWeight: "700" }}
            onPress={() =>
              router.push({ pathname: "/community/post-notice", params: { profile: "1" } })
            }
          >
            Edit profile
          </Text>
        </Text>
      ) : (
        <FormField
          label="Name to show"
          hint="Shown on the post and in messages. A nickname is fine."
          value={posterName}
          onChangeText={setPosterName}
          maxLength={rules.posterName.max}
        />
      )}
      <FieldLabel>{`Photos (optional, up to ${rules.images.max ?? 6})`}</FieldLabel>
      <CommunityImagePicker images={images} onChange={setImages} max={rules.images.max ?? 6} />
      {existing ? (
        <Text style={{ color: colors.textGray, marginBottom: 16 }}>
          {expiryText(existing.expiresAt)}. To keep it up for longer, use Renew
          in My community.
        </Text>
      ) : (
        <ListingPeriodPicker value={listing} onChange={setListing} rules={config?.listing} />
      )}
      <SubmitButton label={existing ? "Save changes" : "Post"} busy={busy} onPress={save} />
    </View>
  );
}

function Flow({ readOnly }: { readOnly: boolean }) {
  const { colors } = useTheme();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { isAuthenticated } = useAuth();
  const myKey = useMyKey();
  const config = useLostFoundFormConfig();
  const noticeSection = useSection("event_notices");
  const profileEnabled = isOpen(noticeSection.state);
  const profile = useQuery({
    queryKey: [...myKey, "notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isAuthenticated && profileEnabled,
    retry: false,
  });
  // Owner-only fetch by id, so any of my posts can be edited (not just
  // the first page of my list).
  const existing = useQuery({
    queryKey: [...myKey, "lost-found", edit],
    queryFn: () => lostFoundService.getMine(edit as string),
    enabled: isAuthenticated && Boolean(edit),
    retry: false,
  });

  if (readOnly) return <Text style={{ color: colors.text }}>Posting is paused at the moment.</Text>;
  if (!isAuthenticated) {
    return (
      <Text style={{ color: colors.primary, fontWeight: "700" }} onPress={promptLogin}>
        Log in to post
      </Text>
    );
  }
  if (config.isLoading || (edit && existing.isLoading) || (profileEnabled && profile.isLoading)) {
    return <ActivityIndicator color={colors.primary} />;
  }
  if (edit && !existing.data) return <Text style={{ color: colors.text }}>Post not found.</Text>;
  if (profileEnabled && !profile.data && !edit) {
    return (
      <View style={{ padding: 8 }}>
        <Text style={{ color: colors.text, fontSize: 19, fontWeight: "800" }}>
          Set up your community profile first
        </Text>
        <Text style={{ color: colors.textGray, marginTop: 6, marginBottom: 16 }}>
          One name and photo for your notices and lost &amp; found posts. Your
          account details stay private.
        </Text>
        <Text
          style={{ color: colors.primary, fontWeight: "700", fontSize: 15 }}
          onPress={() =>
            router.push({ pathname: "/community/post-notice", params: { profile: "1" } })
          }
        >
          Set up my community profile
        </Text>
        <Text
          style={{ color: colors.textGray, fontWeight: "600", marginTop: 16 }}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        >
          Go back
        </Text>
      </View>
    );
  }
  return (
    <LostFoundForm
      key={existing.data?.id ?? "new"}
      existing={existing.data ?? null}
      config={config.data}
      profileName={profile.data?.displayName}
    />
  );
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

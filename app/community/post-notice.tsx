import { useRef, useState } from "react";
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
  combineDateTime,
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
import { useMyKey, useNoticeFormConfig } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, noticesService } from "@/services/communityService";
import type {
  CityRef,
  EventFormConfig,
  EventPost,
  EventProfile,
  EventType,
  ImageRole,
  ListingPeriodInput,
  Visibility,
} from "@/types/community";

/** Images the owner already has, as picker items. */
const asUploaded = (images: { assetId?: string; url: string | null }[]) =>
  images
    .filter((i): i is { assetId: string; url: string | null } => Boolean(i.assetId))
    .map((i) => ({ assetId: i.assetId, url: i.url }));

function ProfileForm({
  profile,
  config,
  editing = false,
  onSaved,
}: {
  profile: EventProfile | null;
  config?: EventFormConfig;
  editing?: boolean;
  onSaved: () => void;
}) {
  const { colors } = useTheme();
  const nameMax = config?.profile.displayName.max ?? 80;
  const aboutMax = config?.profile.about.max ?? 1000;
  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [phone1, setPhone1] = useState(profile?.phone1 ?? "");
  const [phone2, setPhone2] = useState(profile?.phone2 ?? "");
  const [about, setAbout] = useState(profile?.about ?? "");
  const [city, setCity] = useState<CityRef | null>(profile?.city ?? null);
  const [photo, setPhoto] = useState<UploadedImage[]>(
    profile?.photoMediaId ? [{ assetId: profile.photoMediaId, url: profile.photoUrl }] : []
  );
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const photoId = photo[0]?.assetId ?? null;
    try {
      await noticesService.saveProfile({
        displayName: displayName.trim(),
        // null clears an optional field on the server.
        phone1: phone1.trim() || null,
        phone2: phone2.trim() || null,
        about: about.trim() || null,
        cityId: city?.id ?? null,
        // Only send the photo when it changed.
        ...(photoId !== (profile?.photoMediaId ?? null) ? { photoAssetId: photoId } : {}),
      });
      toast.success(editing ? "Profile updated" : "Profile saved — now add your notice");
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the profile"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      {!editing ? (
        <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "800", marginBottom: 6 }}>
          Step 1 of 2 · Your community profile
        </Text>
      ) : null}
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800" }}>
        {profile ? "Edit your community profile" : "Set up your community profile"}
      </Text>
      <Text style={{ color: colors.textGray, marginVertical: 8 }}>
        This name and photo appear on your notices and lost &amp; found posts,
        e.g. &quot;The Mensah Family&quot;. Your account details stay private.
      </Text>
      <FormField label="Family or organiser name" value={displayName} onChangeText={setDisplayName} maxLength={nameMax} />
      <FormField
        label="Contact phone (optional)"
        hint="Hidden until a logged-in visitor taps to see it"
        value={phone1}
        onChangeText={setPhone1}
        keyboardType="phone-pad"
      />
      <FormField label="Second phone (optional)" value={phone2} onChangeText={setPhone2} keyboardType="phone-pad" />
      <CityPickerField value={city} onChange={setCity} />
      <FormField label="About (optional)" value={about} onChangeText={setAbout} multiline maxLength={aboutMax} />
      <FieldLabel>Photo (optional)</FieldLabel>
      <CommunityImagePicker images={photo} onChange={setPhoto} max={1} />
      <SubmitButton label={editing ? "Save profile" : "Save profile & continue"} busy={busy} onPress={save} />
    </View>
  );
}

function NoticeForm({
  existing,
  config,
}: {
  existing: EventPost | null;
  config?: EventFormConfig;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const pick = (role: ImageRole) =>
    asUploaded(existing?.images.filter((i) => i.role === role) ?? []);
  const roleMax = (role: ImageRole, fallback: number) =>
    config?.imageRoles.find((r) => r.value === role)?.max ?? fallback;
  const existingAt = existing?.eventAt ? new Date(existing.eventAt) : null;

  const [eventType, setEventType] = useState<EventType>(
    existing?.eventType ?? config?.eventTypes[0]?.value ?? "FUNERAL"
  );
  // Types are admin-managed. Keep the post's current type selectable even if
  // admins have since switched it off.
  const typeOptions = [
    ...(existing && !config?.eventTypes.some((t) => t.value === existing.eventType)
      ? [{ value: existing.eventType, label: existing.eventTypeLabel ?? existing.eventType }]
      : []),
    ...(config?.eventTypes ?? []).map((t) => ({ value: t.value, label: t.label })),
  ];
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [date, setDate] = useState<Date | null>(existingAt);
  const [time, setTime] = useState(
    existingAt
      ? `${String(existingAt.getHours()).padStart(2, "0")}:${String(existingAt.getMinutes()).padStart(2, "0")}`
      : ""
  );
  const [venue, setVenue] = useState(existing?.venue ?? "");
  const [city, setCity] = useState<CityRef | null>(existing?.city ?? null);
  const [visibility, setVisibility] = useState<Visibility>(
    existing?.visibility ?? config?.visibility.default ?? "PUBLIC"
  );
  const [listing, setListing] = useState<ListingPeriodInput>({
    listingDays: config?.listing.defaultDays ?? 30,
  });
  const [deceased, setDeceased] = useState<UploadedImage[]>(pick("DECEASED_PHOTO"));
  const [poster, setPoster] = useState<UploadedImage[]>(pick("POSTER"));
  const [gallery, setGallery] = useState<UploadedImage[]>(pick("GALLERY"));
  const [extra, setExtra] = useState(() => toExtraValues(existing?.extraDetails));
  const [busy, setBusy] = useState(false);

  const type = config?.eventTypes.find((t) => t.value === eventType);
  const roles =
    type?.imageRoles ??
    existing?.images.map((i) => i.role) ??
    ["POSTER", "GALLERY"];
  const allows = (r: ImageRole) => roles.includes(r);

  const save = async () => {
    setBusy(true);
    const as = (role: ImageRole, list: UploadedImage[]) =>
      (allows(role) ? list : []).map((i) => ({ role, assetId: i.assetId }));
    const fields = {
      eventType,
      title: title.trim(),
      body: body.trim(),
      // null clears a detail on edit; leaving it out would keep the old one.
      eventAt: combineDateTime(date, time) ?? null,
      venue: venue.trim() || null,
      cityId: city?.id ?? null,
      visibility,
      images: [
        ...as("DECEASED_PHOTO", deceased),
        ...as("POSTER", poster),
        ...as("GALLERY", gallery),
      ],
      extraValues: extraPayload(type?.extraFields, extra),
    };
    try {
      const saved = existing
        ? await noticesService.update(existing.id, fields)
        : await noticesService.create({ ...fields, ...listing });
      queryClient.invalidateQueries({ queryKey: ["community"] });
      toast.success(existing ? "Notice updated" : "Notice posted");
      router.replace({ pathname: "/community/notices/[id]", params: { id: saved.id } });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the notice"));
      // An admin may have just changed this type's fields.
      queryClient.invalidateQueries({ queryKey: ["community", "notices", "form-config"] });
      setBusy(false);
    }
  };

  return (
    <View>
      {!existing ? (
        <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "800", marginBottom: 8 }}>
          Step 2 of 2 · Your notice
        </Text>
      ) : null}
      <FieldLabel>Type of notice</FieldLabel>
      <ChoiceChips options={typeOptions} value={eventType} onChange={setEventType} />
      <FormField
        label="Title"
        hint="e.g. Funeral of the late Kofi Mensah"
        value={title}
        onChangeText={setTitle}
        maxLength={config?.fields.title.max ?? 120}
      />
      <FormField
        label="Notice"
        hint="Programme, family details, anything people should know"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={config?.fields.body.max ?? 5000}
      />
      <DateField label="Date (optional)" value={date} onChange={setDate} />
      {date && (
        <FormField label="Time (optional)" hint="24-hour, e.g. 09:30" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} />
      )}
      <FormField
        label="Venue (optional)"
        value={venue}
        onChangeText={setVenue}
        maxLength={config?.fields.venue.max ?? 200}
      />
      <CityPickerField value={city} onChange={setCity} />
      <ExtraFieldInputs fields={type?.extraFields} values={extra} onChange={setExtra} />

      {allows("DECEASED_PHOTO") && (
        <>
          <FieldLabel>Photo of the deceased (optional)</FieldLabel>
          <CommunityImagePicker images={deceased} onChange={setDeceased} max={roleMax("DECEASED_PHOTO", 1)} />
        </>
      )}
      {allows("POSTER") && (
        <>
          <FieldLabel>Poster / obituary image (optional)</FieldLabel>
          <CommunityImagePicker images={poster} onChange={setPoster} max={roleMax("POSTER", 1)} />
        </>
      )}
      {allows("GALLERY") && (
        <>
          <FieldLabel>{`More photos (optional, up to ${roleMax("GALLERY", 8)})`}</FieldLabel>
          <CommunityImagePicker images={gallery} onChange={setGallery} max={roleMax("GALLERY", 8)} />
        </>
      )}

      <FieldLabel>Who can see it</FieldLabel>
      <ChoiceChips
        options={(config?.visibility.options ?? [
          { value: "PUBLIC" as Visibility, label: "Everyone" },
          { value: "UNLISTED" as Visibility, label: "Only people with the link" },
        ]).map((o) => ({ value: o.value, label: o.label }))}
        value={visibility}
        onChange={setVisibility}
      />
      <Text style={{ color: colors.textGray, fontSize: 12, marginBottom: 16 }}>
        Link-only notices are not listed and need a logged-in account to open.
      </Text>
      {existing ? (
        <Text style={{ color: colors.textGray, marginBottom: 16 }}>
          {expiryText(existing.expiresAt)}. To keep it up for longer, use Renew
          in My community posts.
        </Text>
      ) : (
        <ListingPeriodPicker value={listing} onChange={setListing} rules={config?.listing} />
      )}
      <SubmitButton label={existing ? "Save changes" : "Post notice"} busy={busy} onPress={save} />
    </View>
  );
}

function Flow({ readOnly, onProfileSaved }: { readOnly: boolean; onProfileSaved?: () => void }) {
  const { colors } = useTheme();
  const { edit, profile: editProfile } = useLocalSearchParams<{ edit?: string; profile?: string }>();
  const { isAuthenticated } = useAuth();
  const myKey = useMyKey();
  const [profileDone, setProfileDone] = useState(false);
  // Types and limits come from the server; wait for them.
  const config = useNoticeFormConfig();
  const profile = useQuery({
    queryKey: [...myKey, "notice-profile"],
    queryFn: noticesService.myProfile,
    enabled: isAuthenticated,
  });
  // Owner-only fetch by id, so any of my notices can be edited.
  const existing = useQuery({
    queryKey: [...myKey, "notice", edit],
    queryFn: () => noticesService.getMine(edit as string),
    enabled: isAuthenticated && Boolean(edit),
    retry: false,
  });

  if (readOnly) return <Text style={{ color: colors.text }}>Posting is paused at the moment.</Text>;
  if (!isAuthenticated) {
    return (
      <Text style={{ color: colors.primary, fontWeight: "700" }} onPress={promptLogin}>
        Log in to post events & notices
      </Text>
    );
  }
  if (profile.isLoading || config.isLoading || (edit && existing.isLoading)) {
    return <ActivityIndicator color={colors.primary} />;
  }
  if (profile.data?.status === "SUSPENDED") {
    return <Text style={{ color: colors.text }}>Your notices profile is suspended.</Text>;
  }
  if (!profile.data || (editProfile === "1" && !profileDone)) {
    return (
      <ProfileForm
        profile={profile.data ?? null}
        config={config.data}
        editing={editProfile === "1"}
        onSaved={() => {
          setProfileDone(true);
          profile.refetch();
          onProfileSaved?.();
          if (editProfile === "1") router.back();
        }}
      />
    );
  }
  if (edit && !existing.data) return <Text style={{ color: colors.text }}>Notice not found.</Text>;
  return (
    <NoticeForm
      key={existing.data?.id ?? "new"}
      existing={existing.data ?? null}
      config={config.data}
    />
  );
}

export default function PostNoticeScreen() {
  const scrollRef = useRef<ScrollView>(null);
  return (
    <SectionGate section="event_notices">
      {({ readOnly }) => (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ padding: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            <Flow
              readOnly={readOnly}
              onProfileSaved={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SectionGate>
  );
}

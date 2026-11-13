import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { toast } from "sonner-native";
import { CityPickerField } from "@/components/community/CityPickerField";
import {
  DatingPrimaryButton,
  DatingSecondaryButton,
  DatingStepIntro,
  DatingStepShell,
} from "@/components/dating/DatingSetupChrome";
import {
  choosePhotoSource,
  pickDatingPhoto,
  uploadDatingProfilePhoto,
} from "@/components/dating/datingPhoto";
import SearchableSelectModal from "@/components/ui/SearchableSelectModal";
import { useTheme } from "@/hooks/useTheme";
import { useMyDatingProfile, useMyKey } from "@/hooks/useCommunity";
import { apiErrorMessage, datingService } from "@/services/communityService";
import type {
  CityRef,
  DatingGender,
  DatingLookingFor,
} from "@/types/community";

const GENDER_OPTIONS: { value: DatingGender; label: string }[] = [
  { value: "MAN", label: "Man" },
  { value: "WOMAN", label: "Woman" },
];

const LOOKING_OPTIONS: { value: DatingLookingFor; label: string }[] = [
  { value: "WOMAN", label: "Woman" },
  { value: "MAN", label: "Man" },
  { value: "ANYONE", label: "Anyone" },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 83 }, (_, index) => {
  const year = CURRENT_YEAR - 18 - index;
  return { label: String(year), value: year };
});

function ChoiceRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.choiceRow}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.choice,
              {
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected
                  ? colors.primaryLight
                  : colors.background,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.choiceText,
                { color: selected ? colors.primary : colors.text },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function DatingProfileStep() {
  const { colors } = useTheme();
  const profileQuery = useMyDatingProfile(true);
  const myKey = useMyKey();
  const queryClient = useQueryClient();

  const profile = profileQuery.data ?? null;
  const [nickname, setNickname] = useState("");
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [gender, setGender] = useState<DatingGender>("MAN");
  const [lookingFor, setLookingFor] = useState<DatingLookingFor>("WOMAN");
  const [city, setCity] = useState<CityRef | null>(null);
  const [about, setAbout] = useState("");
  const [photoAssetId, setPhotoAssetId] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setNickname(profile.nickname);
    setBirthYear(profile.birthYear);
    setGender(profile.gender);
    setLookingFor(profile.lookingFor);
    setCity(profile.city);
    setAbout(profile.about ?? "");
    setPhotoUrl(profile.photoUrl);
    // Only hydrate when switching to a different profile. A refetch after a
    // save must not wipe edits the user is still making.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const pickPhoto = async () => {
    const source = await choosePhotoSource("Add your public dating photo");
    if (!source) return;

    setUploadingPhoto(true);
    try {
      const asset = await pickDatingPhoto({ source, frontCamera: true });
      if (!asset) return;
      const uploaded = await uploadDatingProfilePhoto(asset);
      setPhotoAssetId(uploaded.assetId);
      setPhotoUrl(uploaded.url);
    } catch (error) {
      Alert.alert(
        "Could not upload photo",
        apiErrorMessage(error, "Please try a different photo and try again.")
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const save = async () => {
    const cleanNickname = nickname.trim();
    if (cleanNickname.length < 3 || cleanNickname.length > 24) {
      Alert.alert(
        "Nickname required",
        "Choose a dating nickname between 3 and 24 characters."
      );
      return;
    }
    if (!birthYear) {
      Alert.alert("Year of birth required", "Select your year of birth.");
      return;
    }
    if (birthYear > CURRENT_YEAR - 18) {
      Alert.alert(
        "You must be 18 or older",
        "Dating is only available to adults aged 18 and over."
      );
      return;
    }
    if (about.length > 300) {
      Alert.alert("About me is too long", "Keep it to 300 characters or less.");
      return;
    }
    if (!photoAssetId && !profile?.photoUrl) {
      Alert.alert(
        "Public dating photo required",
        "Add a public dating photo before saving your profile."
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nickname: cleanNickname,
        birthYear,
        gender,
        lookingFor,
        about: about.trim() || null,
        cityId: city?.id ?? null,
        ...(photoAssetId ? { photoAssetId } : {}),
      };

      if (profile) await datingService.updateProfile(payload);
      else await datingService.createProfile(payload);

      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-profile"],
      });
      toast.success(
        profile ? "Dating profile updated" : "Dating profile created",
        {
          description: "Your profile is private until it is approved.",
        }
      );
      router.replace("/dating" as never);
    } catch (error) {
      Alert.alert(
        "Could not save profile",
        apiErrorMessage(error, "Please check your details and try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  if (profileQuery.isLoading) {
    return (
      <DatingStepShell step={3}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </DatingStepShell>
    );
  }

  return (
    <DatingStepShell
      step={3}
      footer={
        <DatingPrimaryButton
          label="Save Dating Profile"
          icon="check"
          loading={saving}
          onPress={() => void save()}
        />
      }
    >
      <DatingStepIntro
        icon="account-outline"
        title="Create your dating profile"
        description="Add your dating details and a short intro to help you connect with the right people."
      />

      {profile?.status === "PENDING_REVIEW" ? (
        <View
          style={[
            styles.notice,
            { backgroundColor: colors.warningLight },
          ]}
        >
          <MaterialCommunityIcons
            name="clock-outline"
            size={19}
            color={colors.warning}
          />
          <Text style={[styles.noticeText, { color: colors.text }]}>
            Your profile is in review. Saving changes will send it back for
            another review.
          </Text>
        </View>
      ) : null}

      <View style={styles.twoColumn}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            Dating nickname
          </Text>
          <TextInput
            value={nickname}
            onChangeText={setNickname}
            placeholder="e.g. SunnyAma"
            placeholderTextColor={colors.placeholder}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={24}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            Year of birth
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select year of birth"
            onPress={() => setShowYearPicker(true)}
            style={({ pressed }) => [
              styles.select,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text
              style={{
                color: birthYear ? colors.text : colors.placeholder,
                fontSize: 15,
              }}
            >
              {birthYear ? String(birthYear) : "Select year"}
            </Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={20}
              color={colors.textGray}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.twoColumn}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>I am a</Text>
          <ChoiceRow options={GENDER_OPTIONS} value={gender} onChange={setGender} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            Looking for
          </Text>
          <ChoiceRow
            options={LOOKING_OPTIONS}
            value={lookingFor}
            onChange={setLookingFor}
          />
        </View>
      </View>

      <CityPickerField
        value={city}
        onChange={setCity}
        label="City (optional)"
      />

      <Text style={[styles.label, { color: colors.text }]}>About me</Text>
      <TextInput
        value={about}
        onChangeText={setAbout}
        placeholder="A short intro about your interests, values and what you're looking for..."
        placeholderTextColor={colors.placeholder}
        multiline
        textAlignVertical="top"
        maxLength={300}
        style={[
          styles.textArea,
          {
            color: colors.text,
            borderColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}
      />
      <Text style={[styles.counter, { color: colors.textGray }]}>
        {about.length}/300
      </Text>

      <View style={styles.requiredLabelRow}>
        <Text style={[styles.label, { color: colors.text }]}>
          Public dating photo
        </Text>
        <Text style={[styles.requiredMark, { color: colors.error }]}>*</Text>
      </View>
      <View style={styles.photoRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change public dating photo"
          onPress={() => void pickPhoto()}
          style={[
            styles.photoPreview,
            { backgroundColor: colors.backgroundGray, borderColor: colors.border },
          ]}
        >
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          ) : (
            <MaterialCommunityIcons
              name="account-outline"
              size={34}
              color={colors.textLightGray}
            />
          )}
          {uploadingPhoto ? (
            <View style={styles.photoBusy}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null}
        </Pressable>
        <DatingSecondaryButton
          label={photoUrl ? "Change photo" : "Add photo"}
          icon="camera-outline"
          onPress={() => void pickPhoto()}
          disabled={uploadingPhoto}
        />
      </View>

      <Text style={[styles.hint, { color: colors.textGray }]}>
        Required. Your photo is shown on your dating profile. You can change it
        later before verification.
      </Text>

      <SearchableSelectModal
        visible={showYearPicker}
        title="Year of birth"
        options={YEAR_OPTIONS}
        value={birthYear ?? undefined}
        onClose={() => setShowYearPicker(false)}
        onSelect={(value) => {
          setBirthYear(Number(value));
          setShowYearPicker(false);
        }}
      />
    </DatingStepShell>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: 40, alignItems: "center" },
  label: { fontSize: 14, fontWeight: "800", marginBottom: 8 },
  requiredLabelRow: { flexDirection: "row", alignItems: "flex-start" },
  requiredMark: { fontSize: 14, fontWeight: "800", marginLeft: 3, marginBottom: 8 },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    fontSize: 15,
  },
  select: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  twoColumn: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  choice: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceText: { fontSize: 13, fontWeight: "700" },
  textArea: {
    minHeight: 112,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  counter: { fontSize: 11, textAlign: "right", marginTop: 5, marginBottom: 18 },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  photoPreview: {
    width: 76,
    height: 76,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoBusy: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  hint: { fontSize: 11.5, lineHeight: 16, marginTop: 9 },
  notice: {
    borderRadius: 13,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginBottom: 20,
  },
  noticeText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
});

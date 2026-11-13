import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  DatingPrimaryButton,
  DatingSecondaryButton,
  DatingStepIntro,
  DatingStepShell,
} from "@/components/dating/DatingSetupChrome";
import { useDatingSetupDraft } from "@/components/dating/DatingSetupContext";
import {
  choosePhotoSource,
  pickDatingPhoto,
  uploadKycPhoto,
} from "@/components/dating/datingPhoto";
import { useTheme } from "@/hooks/useTheme";
import { useMyDatingKyc } from "@/hooks/useCommunity";
import { apiErrorMessage } from "@/services/communityService";
import type { DatingDocumentType } from "@/types/community";

const DOCUMENT_OPTIONS: {
  value: DatingDocumentType;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
}[] = [
  {
    value: "NATIONAL_ID",
    label: "National ID (Ghana Card)",
    icon: "card-account-details-outline",
  },
  {
    value: "DRIVERS_LICENSE",
    label: "Driver's Licence",
    icon: "car-outline",
  },
  { value: "PASSPORT", label: "Passport", icon: "passport" },
];

const STATUS_LABEL: Record<string, string> = {
  PENDING: "In review",
  APPROVED: "Verified",
  INFO_REQUESTED: "More information needed",
  REJECTED: "Resubmission needed",
};

function formatDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DatingIdentityStep() {
  const { colors } = useTheme();
  const draft = useDatingSetupDraft();
  const kycQuery = useMyDatingKyc(true);
  const [uploading, setUploading] = useState(false);

  const kyc = kycQuery.data ?? null;
  const alreadySubmitted =
    !!kyc && kyc.status !== "REJECTED" && kyc.status !== "INFO_REQUESTED";

  const goToPhotos = () =>
    router.push("/dating-setup/photos" as never);

  const handleUpload = async () => {
    const documentNumber = draft.documentNumber.trim();
    if (documentNumber.length < 5) {
      Alert.alert(
        "Document number required",
        "Enter the number printed on your ID (at least 5 characters)."
      );
      return;
    }
    if (!draft.consent) {
      Alert.alert(
        "Consent required",
        "Please confirm that you consent to ID and face verification."
      );
      return;
    }

    const source = await choosePhotoSource("Add your ID photo");
    if (!source) return;

    setUploading(true);
    try {
      const asset = await pickDatingPhoto({ source });
      if (!asset) return;
      const { key } = await uploadKycPhoto(asset);
      draft.setDocument(key, asset.uri);
    } catch (error) {
      Alert.alert(
        "Could not upload ID photo",
        apiErrorMessage(error, "Please try a different photo and try again.")
      );
    } finally {
      setUploading(false);
    }
  };

  if (kycQuery.isLoading) {
    return (
      <DatingStepShell step={1}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </DatingStepShell>
    );
  }

  if (alreadySubmitted && kyc) {
    return (
      <DatingStepShell
        step={1}
        footer={
          <DatingPrimaryButton
            label="Continue to Photos"
            icon="arrow-right"
            onPress={goToPhotos}
          />
        }
      >
        <DatingStepIntro
          icon="shield-check-outline"
          title="Verify your identity"
          description="Add a government-issued ID to confirm your identity and keep the community safe and trusted."
        />
        <View
          style={[
            styles.statusCard,
            { backgroundColor: colors.primaryLight, borderColor: colors.primary + "44" },
          ]}
        >
          <View
            style={[
              styles.statusIcon,
              { backgroundColor: colors.background },
            ]}
          >
            <MaterialCommunityIcons
              name={kyc.status === "APPROVED" ? "check-decagram" : "clock-outline"}
              size={34}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            Identity verification submitted
          </Text>
          <Text style={[styles.statusText, { color: colors.textGray }]}>
            Your government ID is stored in a private vault. It is never shown
            on your dating profile and is deleted 30 days after review.
          </Text>
          <View style={styles.statusMeta}>
            <Text style={[styles.statusMetaLabel, { color: colors.textGray }]}>
              Status
            </Text>
            <Text style={[styles.statusMetaValue, { color: colors.primary }]}>
              {STATUS_LABEL[kyc.status] ?? kyc.status}
            </Text>
          </View>
          {kyc.submittedAt ? (
            <View style={styles.statusMeta}>
              <Text style={[styles.statusMetaLabel, { color: colors.textGray }]}>
                Submitted
              </Text>
              <Text style={[styles.statusMetaValue, { color: colors.text }]}>
                {formatDate(kyc.submittedAt)}
              </Text>
            </View>
          ) : null}
        </View>
      </DatingStepShell>
    );
  }

  return (
    <DatingStepShell
      step={1}
      footer={
        <DatingPrimaryButton
          label={draft.documentKey ? "Continue to Photos" : "Upload ID Photo"}
          icon={draft.documentKey ? "arrow-right" : "camera-outline"}
          loading={uploading}
          onPress={() => (draft.documentKey ? goToPhotos() : void handleUpload())}
        />
      }
    >
      <DatingStepIntro
        icon="shield-check-outline"
        title="Verify your identity"
        description="Add a government-issued ID to confirm your identity and keep the community safe and trusted."
      />

      {kyc?.status === "INFO_REQUESTED" || kyc?.status === "REJECTED" ? (
        <View
          style={[
            styles.reviewerNote,
            { backgroundColor: colors.errorLight, borderColor: colors.error + "33" },
          ]}
        >
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={19}
            color={colors.error}
          />
          <Text style={[styles.reviewerText, { color: colors.text }]}>
            {kyc.infoRequestMessage ||
              kyc.decisionReason ||
              "Please resubmit your identity document and verification photos."}
          </Text>
        </View>
      ) : null}

      <Text style={[styles.fieldLabel, { color: colors.text }]}>
        Select ID type
      </Text>
      <View style={{ gap: 9, marginBottom: 22 }}>
        {DOCUMENT_OPTIONS.map((option) => {
          const selected = draft.documentType === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => draft.setDocumentType(option.value)}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected
                    ? colors.primaryLight
                    : colors.background,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={option.icon}
                size={24}
                color={selected ? colors.primary : colors.textGray}
              />
              <Text style={[styles.optionLabel, { color: colors.text }]}>
                {option.label}
              </Text>
              <View
                style={[
                  styles.radio,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primary : "transparent",
                  },
                ]}
              >
                {selected ? (
                  <MaterialCommunityIcons name="check" size={15} color="#fff" />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.fieldLabel, { color: colors.text }]}>
        Document number
      </Text>
      <TextInput
        value={draft.documentNumber}
        onChangeText={draft.setDocumentNumber}
        placeholder="e.g. GHA-123456789-0"
        placeholderTextColor={colors.placeholder}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={32}
        style={[
          styles.input,
          {
            color: colors.text,
            borderColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}
      />
      <Text style={[styles.hint, { color: colors.textGray }]}>
        This is hashed immediately and never stored in plain text.
      </Text>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: draft.consent }}
        onPress={() => draft.setConsent(!draft.consent)}
        style={({ pressed }) => [
          styles.consentRow,
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: draft.consent ? colors.primary : colors.border,
              backgroundColor: draft.consent ? colors.primary : "transparent",
            },
          ]}
        >
          {draft.consent ? (
            <MaterialCommunityIcons name="check" size={16} color="#fff" />
          ) : null}
        </View>
        <Text style={[styles.consentText, { color: colors.text }]}>
          I consent to ID verification and 3 face photos. My verification data
          will be stored securely, not shown to other users, and automatically
          deleted 30 days after review.
        </Text>
      </Pressable>

      {draft.documentKey ? (
        <View
          style={[
            styles.uploaded,
            { borderColor: colors.border, backgroundColor: colors.backgroundGray },
          ]}
        >
          {draft.documentUri ? (
            <Image
              source={{ uri: draft.documentUri }}
              style={styles.uploadedImage}
              contentFit="cover"
            />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={[styles.uploadedTitle, { color: colors.text }]}>
              ID photo added
            </Text>
            <Text style={[styles.uploadedText, { color: colors.textGray }]}>
              Your document is ready to be submitted with your face photos.
            </Text>
          </View>
          <DatingSecondaryButton
            label="Replace"
            icon="camera-outline"
            onPress={() => void handleUpload()}
          />
        </View>
      ) : null}
    </DatingStepShell>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: 40, alignItems: "center" },
  fieldLabel: { fontSize: 15, fontWeight: "800", marginBottom: 9 },
  option: {
    minHeight: 58,
    borderWidth: 1.5,
    borderRadius: 13,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  optionLabel: { flex: 1, fontSize: 15, fontWeight: "600" },
  radio: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  hint: { fontSize: 11.5, marginTop: 7, marginBottom: 18 },
  consentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginBottom: 18,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  consentText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  uploaded: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  uploadedImage: { width: 54, height: 54, borderRadius: 9 },
  uploadedTitle: { fontSize: 13.5, fontWeight: "800" },
  uploadedText: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  reviewerNote: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginBottom: 20,
  },
  reviewerText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  statusCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
  },
  statusIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  statusTitle: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  statusText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6,
  },
  statusMeta: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  statusMetaLabel: { fontSize: 12.5 },
  statusMetaValue: { fontSize: 13, fontWeight: "800" },
});

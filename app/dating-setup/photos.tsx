import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  DatingPrimaryButton,
  DatingSecondaryButton,
  DatingStepIntro,
  DatingStepShell,
} from "@/components/dating/DatingSetupChrome";
import { useDatingSetupDraft } from "@/components/dating/DatingSetupContext";
import { DatingFaceCaptureModal } from "@/components/dating/DatingFaceCaptureModal";
import { useTheme } from "@/hooks/useTheme";
import { useMyDatingKyc, useMyKey } from "@/hooks/useCommunity";
import { apiErrorMessage, datingService } from "@/services/communityService";
import { toast } from "sonner-native";

const POSES = [
  { key: "front", label: "Front face", pose: "CENTER" as const },
  { key: "left", label: "Left angle", pose: "LEFT" as const },
  { key: "right", label: "Right angle", pose: "RIGHT" as const },
];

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

export default function DatingPhotosStep() {
  const { colors } = useTheme();
  const draft = useDatingSetupDraft();
  const kycQuery = useMyDatingKyc(true);
  const myKey = useMyKey();
  const queryClient = useQueryClient();
  const [showCapture, setShowCapture] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const kyc = kycQuery.data ?? null;
  const alreadySubmitted =
    !!kyc && kyc.status !== "REJECTED" && kyc.status !== "INFO_REQUESTED";
  const capturedCount = draft.faceKeys.filter(Boolean).length;
  const allCaptured = capturedCount === 3;
  const firstMissing = draft.faceKeys.findIndex((key) => !key);
  const activePose = firstMissing >= 0 ? firstMissing : 0;
  const previewUri =
    draft.faceUris[0] || draft.faceUris.find((uri) => Boolean(uri)) || null;

  const goToProfile = () =>
    router.replace("/dating-setup/profile" as never);

  const submit = async () => {
    if (!draft.documentKey) {
      Alert.alert(
        "ID photo missing",
        "Add your government ID photo before submitting verification."
      );
      return;
    }
    if (!allCaptured) {
      Alert.alert(
        "Face scan incomplete",
        "Complete the front, left and right face photos first."
      );
      return;
    }
    if (!draft.consent) {
      Alert.alert(
        "Consent required",
        "Return to the ID step and consent to identity verification."
      );
      return;
    }

    setSubmitting(true);
    try {
      await datingService.submitKyc({
        consent: draft.consent,
        documentType: draft.documentType,
        documentNumber: draft.documentNumber.trim(),
        documentKey: draft.documentKey,
        faceKeys: draft.faceKeys,
      });
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-kyc"],
      });
      draft.reset();
      toast.success("Verification submitted", {
        description: "We'll review your ID and photos privately.",
      });
      goToProfile();
    } catch (error) {
      Alert.alert(
        "Could not submit verification",
        apiErrorMessage(error, "Please check your details and try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (kycQuery.isLoading) {
    return (
      <DatingStepShell step={2}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </DatingStepShell>
    );
  }

  if (alreadySubmitted && kyc) {
    return (
      <DatingStepShell
        step={2}
        footer={
          <DatingPrimaryButton
            label="Continue to Profile"
            icon="arrow-right"
            onPress={goToProfile}
          />
        }
      >
        <DatingStepIntro
          icon="face-recognition"
          title="Take verification photos"
          description="Three clear face photos from different angles confirm you're a real person."
        />
        <View
          style={[
            styles.statusCard,
            { backgroundColor: colors.primaryLight, borderColor: colors.primary + "44" },
          ]}
        >
          <View style={[styles.statusIcon, { backgroundColor: colors.background }]}>
            <MaterialCommunityIcons
              name={kyc.status === "APPROVED" ? "check-decagram" : "clock-outline"}
              size={34}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            Verification photos submitted
          </Text>
          <Text style={[styles.statusText, { color: colors.textGray }]}>
            Your three face photos are stored in the private verification vault.
            They are never shown to other users and are deleted 30 days after
            review.
          </Text>
          <View style={styles.statusMeta}>
            <Text style={[styles.statusMetaLabel, { color: colors.textGray }]}>
              Status
            </Text>
            <Text style={[styles.statusMetaValue, { color: colors.primary }]}>
              {kyc.status === "APPROVED" ? "Verified" : "In review"}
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

  if (!draft.documentKey) {
    return (
      <DatingStepShell
        step={2}
        footer={
          <DatingPrimaryButton
            label="Go to ID Step"
            icon="arrow-left"
            onPress={() => router.replace("/dating-setup/identity" as never)}
          />
        }
      >
        <DatingStepIntro
          icon="face-recognition"
          title="Take verification photos"
          description="First add your government ID photo, then take three face photos."
        />
        <View
          style={[
            styles.statusCard,
            { backgroundColor: colors.backgroundGray, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons
            name="card-account-details-outline"
            size={38}
            color={colors.textGray}
          />
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            Your ID photo is missing
          </Text>
          <Text style={[styles.statusText, { color: colors.textGray }]}>
            Complete the identity step first. Your ID and face photos are
            submitted together for verification.
          </Text>
        </View>
      </DatingStepShell>
    );
  }

  return (
    <DatingStepShell
      step={2}
      footer={
        <DatingPrimaryButton
          label={
            allCaptured
              ? "Submit for Verification"
              : capturedCount > 0
                ? "Continue Face Scan"
                : "Start Face Scan"
          }
          icon={allCaptured ? "shield-check-outline" : "camera-outline"}
          loading={submitting}
          onPress={() => (allCaptured ? void submit() : setShowCapture(true))}
        />
      }
    >
      <DatingStepIntro
        icon="face-recognition"
        title="Take verification photos"
        description="Take 3 clear face photos from different angles to confirm you're a real person."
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
              "Please retake your verification photos."}
          </Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open face verification camera"
        onPress={() => setShowCapture(true)}
        style={[
          styles.preview,
          { backgroundColor: colors.backgroundGray, borderColor: colors.border },
        ]}
      >
        {previewUri ? (
          <Image
            source={{ uri: previewUri }}
            style={styles.previewImage}
            contentFit="cover"
          />
        ) : (
          <View style={styles.previewPlaceholder}>
            <MaterialCommunityIcons
              name="camera-outline"
              size={44}
              color={colors.primary}
            />
            <Text style={[styles.previewHint, { color: colors.textGray }]}>
              Tap to open the camera
            </Text>
          </View>
        )}
        <View style={[styles.corner, styles.cornerTopLeft, { borderColor: colors.primary }]} />
        <View style={[styles.corner, styles.cornerTopRight, { borderColor: colors.primary }]} />
        <View style={[styles.corner, styles.cornerBottomLeft, { borderColor: colors.primary }]} />
        <View style={[styles.corner, styles.cornerBottomRight, { borderColor: colors.primary }]} />
        <View style={[styles.poseTag, { backgroundColor: colors.background }]}>
          <Text style={[styles.poseTagText, { color: colors.text }]}>
            {allCaptured
              ? "All 3 angles captured"
              : capturedCount > 0
                ? `${capturedCount} of 3 captured`
                : "Front • Left • Right"}
          </Text>
        </View>
      </Pressable>

      <View style={styles.poseRow}>
        {POSES.map((pose, index) => {
          const selected = activePose === index;
          const captured = Boolean(draft.faceKeys[index]);
          return (
            <Pressable
              key={pose.key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setShowCapture(true)}
              style={({ pressed }) => [
                styles.poseCard,
                {
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected
                    ? colors.primaryLight
                    : colors.background,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={captured ? "check-circle" : "account-outline"}
                size={32}
                color={selected || captured ? colors.primary : colors.textGray}
              />
              <Text
                style={[
                  styles.poseLabel,
                  { color: selected ? colors.primary : colors.text },
                ]}
              >
                {pose.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.tips, { backgroundColor: colors.primaryLight }]}>
        <View style={styles.tipsHeader}>
          <MaterialCommunityIcons
            name="lightbulb-on-outline"
            size={22}
            color={colors.primary}
          />
          <Text style={[styles.tipsTitle, { color: colors.text }]}>
            Photo tips
          </Text>
        </View>
        {[
          "Use a well-lit area",
          "Remove glasses, hat or face covering",
          "Keep a neutral or natural expression",
          "Keep your face inside the oval guide",
        ].map((tip) => (
          <View key={tip} style={styles.tipRow}>
            <Text style={[styles.tipBullet, { color: colors.text }]}>•</Text>
            <Text style={[styles.tipText, { color: colors.text }]}>{tip}</Text>
          </View>
        ))}
      </View>

      {capturedCount > 0 ? (
        <View style={{ marginTop: 14 }}>
          <DatingSecondaryButton
            label="Retake Face Scan"
            icon="camera-retake-outline"
            onPress={() => setShowCapture(true)}
          />
        </View>
      ) : null}

      <DatingFaceCaptureModal
        visible={showCapture}
        onClose={() => setShowCapture(false)}
        onComplete={({ faceKeys, faceUris }) => {
          draft.setFace(0, faceKeys[0], faceUris[0]);
          draft.setFace(1, faceKeys[1], faceUris[1]);
          draft.setFace(2, faceKeys[2], faceUris[2]);
          setShowCapture(false);
          toast.success("Face photos ready", {
            description: "Submit them with your ID to finish verification.",
          });
        }}
      />
    </DatingStepShell>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: 40, alignItems: "center" },
  preview: {
    width: 218,
    height: 218,
    borderRadius: 109,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginBottom: 20,
    overflow: "hidden",
  },
  previewImage: { width: "100%", height: "100%" },
  previewPlaceholder: { alignItems: "center", gap: 8 },
  previewHint: { fontSize: 12, fontWeight: "600" },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
  },
  cornerTopLeft: {
    top: 20,
    left: 20,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 9,
  },
  cornerTopRight: {
    top: 20,
    right: 20,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 9,
  },
  cornerBottomLeft: {
    bottom: 20,
    left: 20,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 9,
  },
  cornerBottomRight: {
    bottom: 20,
    right: 20,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 9,
  },
  poseTag: {
    position: "absolute",
    bottom: 24,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  poseTagText: { fontSize: 11, fontWeight: "800" },
  poseRow: { flexDirection: "row", gap: 9, marginBottom: 20 },
  poseCard: {
    flex: 1,
    minHeight: 86,
    borderWidth: 1.5,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  poseLabel: { fontSize: 12, fontWeight: "700", textAlign: "center" },
  tips: { borderRadius: 15, padding: 15 },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  tipsTitle: { fontSize: 14, fontWeight: "800" },
  tipRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  tipBullet: { fontSize: 14, lineHeight: 18 },
  tipText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  reviewerNote: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginBottom: 18,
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
  statusTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 8,
  },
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

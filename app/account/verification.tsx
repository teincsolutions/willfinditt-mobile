import BusinessVerificationModal from "@/components/kyc/BusinessVerificationModal";
import DocumentUploadModal from "@/components/kyc/DocumentUploadModal";
import FaceVerificationModal from "@/components/kyc/FaceVerificationModal";
import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import { BackButton } from "@/components/ui/BackButton";
import { Header } from "@/components/ui/Header";
import PrimaryButton from "@/components/ui/PrimaryButton";
import { useAuth } from "@/hooks/useAuth";
import { useMySeller } from "@/hooks/useSeller";
import { useTheme } from "@/hooks/useTheme";
import {
  BusinessDocument,
  DocumentType,
  VerificationStatus,
  VerificationType,
} from "@/types";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { toast } from "sonner-native";

interface IdentityData {
  documentType: DocumentType;
  documentNumber: string;
  fullName?: string;
  documentIssueDate?: string;
  documentExpiryDate?: string;
  address: string;
  documents: string[];
  additionalNotes?: string;
}

interface BusinessData {
  businessRegistrationNumber: string;
  tin?: string;
  businessAddress: string;
  businessDocuments: BusinessDocument[];
}

export default function VerificationScreen() {
  const { colors, spacing, icons } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isLoading: isAuthLoading } = useAuth();
  const { submitVerificationAsync, isSubmittingVerification, sellerProfile } =
    useMySeller();

  const verification = sellerProfile?.verification;
  const status = verification?.status;
  const isPending = status === VerificationStatus.PENDING;
  const isApproved = status === VerificationStatus.APPROVED;
  const canStart = !isPending && !isApproved;

  const [verificationType, setVerificationType] = useState<VerificationType>(
    verification?.verificationType || "INDIVIDUAL",
  );
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [showBusinessModal, setShowBusinessModal] = useState(false);
  const [showFaceModal, setShowFaceModal] = useState(false);
  const [documentData, setDocumentData] = useState<IdentityData | null>(null);
  const [businessData, setBusinessData] = useState<BusinessData | null>(null);
  const [consent, setConsent] = useState(
    Boolean(verification && status !== VerificationStatus.REJECTED),
  );

  const handleDocumentUploadComplete = (data: IdentityData) => {
    setDocumentData(data);
    setShowDocumentModal(false);
    if (verificationType === "BUSINESS") {
      setShowBusinessModal(true);
    } else {
      setShowFaceModal(true);
    }
  };

  const handleBusinessComplete = (data: BusinessData) => {
    setBusinessData(data);
    setShowBusinessModal(false);
    setShowFaceModal(true);
  };

  const handleFaceVerificationComplete = async (
    facePhotoUrls: string[],
    metadata?: Record<string, unknown>,
  ) => {
    if (!documentData) {
      toast.error("Document data is missing. Please start again.");
      return;
    }

    if (!sellerProfile?.id) {
      toast.error("Seller profile not found. Please create one first.");
      return;
    }

    if (verificationType === "BUSINESS" && !businessData) {
      toast.error("Business details are missing. Please start again.");
      return;
    }

    try {
      await submitVerificationAsync({
        verificationType,
        documentType: documentData.documentType,
        documentNumber: documentData.documentNumber,
        fullName: documentData.fullName,
        documentIssueDate: documentData.documentIssueDate,
        documentExpiryDate: documentData.documentExpiryDate,
        address: documentData.address,
        documents: documentData.documents,
        businessRegistrationNumber: businessData?.businessRegistrationNumber,
        tin: businessData?.tin,
        businessAddress: businessData?.businessAddress,
        businessDocuments:
          verificationType === "BUSINESS"
            ? businessData?.businessDocuments
            : undefined,
        facePhoto: facePhotoUrls,
        faceCapture: metadata,
        sellerNotes: documentData.additionalNotes,
        consent: true,
      });

      toast.success("Verification submitted successfully!", {
        description: "Your verification request is now under review.",
      });
      setDocumentData(null);
      setBusinessData(null);
      setShowFaceModal(false);
      router.push("/account/business");
    } catch (error: any) {
      console.error("Verification submission error:", error);
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to submit verification",
      );
    }
  };

  if (isAuthLoading) {
    return (
      <AppView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </AppView>
    );
  }

  if (!sellerProfile) {
    return (
      <AppView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
          padding: spacing.xl,
        }}
      >
        <Stack.Screen
          options={{
            header: () => (
              <Header
                backgroundColor={colors.background}
                navRowStyle={{ paddingHorizontal: spacing.md }}
                left={<BackButton />}
              />
            ),
          }}
        />
        <AppText
          variant="lg"
          style={{ textAlign: "center", marginBottom: spacing.md }}
        >
          No Seller Profile Found
        </AppText>
        <AppText style={{ textAlign: "center", color: colors.textGray }}>
          You need to create a business profile before you can submit a
          verification request.
        </AppText>
        <PrimaryButton
          title="Create Business Profile"
          onPress={() => router.push("/account/edit-business")}
          style={{ marginTop: spacing.lg }}
        />
      </AppView>
    );
  }

  const statusTone = getStatusTone(status, colors);
  const canSubmit = canStart && consent && !isSubmittingVerification;

  const identityInitialData = useMemo(
    () =>
      verification
        ? {
            documentType: verification.documentType,
            documentNumber: verification.documentNumber,
            fullName: verification.fullName || undefined,
            documentIssueDate: verification.documentIssueDate || undefined,
            documentExpiryDate: verification.documentExpiryDate || undefined,
            address: verification.address,
            additionalNotes: verification.sellerNotes || undefined,
          }
        : null,
    [verification],
  );

  const businessInitialData = useMemo(
    () =>
      verification
        ? {
            businessRegistrationNumber: verification.businessRegistrationNumber,
            tin: verification.tin,
            businessAddress: verification.businessAddress,
            businessDocuments: verification.businessDocuments || [],
          }
        : null,
    [verification],
  );

  return (
    <AppView style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          header: () => (
            <Header
              backgroundColor={colors.background}
              navRowStyle={{ paddingHorizontal: spacing.md }}
              left={<BackButton />}
            />
          ),
        }}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: insets.bottom + 130,
        }}
      >
        <AppText variant="xl" style={{ fontWeight: "700" }}>
          Seller verification
        </AppText>
        <AppText style={{ color: colors.textGray, marginTop: spacing.xs }}>
          Verify your identity and business to earn a verified seller badge.
        </AppText>

        {verification && (
          <AppView
            style={{
              padding: spacing.md,
              backgroundColor: statusTone.background,
              borderRadius: spacing.sm,
              marginTop: spacing.lg,
            }}
          >
            <AppText
              variant="md"
              style={{ fontWeight: "700", color: statusTone.color }}
            >
              {statusTone.title}
            </AppText>
            <AppText
              variant="sm"
              style={{ marginTop: spacing.xs, color: colors.textGray }}
            >
              {getStatusDescription(verification)}
            </AppText>
          </AppView>
        )}

        <AppView style={{ marginTop: spacing.lg }}>
          <AppText variant="md" style={{ fontWeight: "600" }}>
            Verification type
          </AppText>
          <AppView
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              marginTop: spacing.sm,
            }}
          >
            {(
              [
                { value: "INDIVIDUAL", label: "Individual seller" },
                { value: "BUSINESS", label: "Registered business" },
              ] as Array<{ value: VerificationType; label: string }>
            ).map((option) => {
              const selected = verificationType === option.value;
              return (
                <Pressable
                  key={option.value}
                  disabled={!canStart}
                  onPress={() => setVerificationType(option.value)}
                  style={{
                    flex: 1,
                    padding: spacing.md,
                    borderRadius: spacing.sm,
                    borderWidth: 2,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected
                      ? colors.primaryLight
                      : colors.backgroundSecondary,
                  }}
                >
                  <Feather
                    name={selected ? "check-circle" : "circle"}
                    size={icons.md}
                    color={selected ? colors.primary : colors.iconGray}
                  />
                  <AppText
                    variant="sm"
                    style={{ marginTop: spacing.xs, fontWeight: "600" }}
                  >
                    {option.label}
                  </AppText>
                  <AppText variant="xs" style={{ color: colors.textGray }}>
                    {option.value === "BUSINESS"
                      ? "ID + business documents"
                      : "Government ID + selfie"}
                  </AppText>
                </Pressable>
              );
            })}
          </AppView>
        </AppView>

        <View style={{ paddingVertical: spacing.lg }}>
          <View style={{ gap: spacing.md, alignItems: "center" }}>
            <Image
              source={require("@/assets/images/face-scan.svg")}
              style={{ width: 150, height: 150 }}
            />
            <AppText variant="lg" style={{ fontWeight: "600" }}>
              {verificationType === "BUSINESS"
                ? "Business verification"
                : "Identity verification"}
            </AppText>
            <AppText style={{ textAlign: "center", color: colors.textGray }}>
              You will need:
            </AppText>

            <AppView
              style={{
                width: "100%",
                gap: spacing.md,
                paddingHorizontal: spacing.md,
              }}
            >
              <InstructionRow
                number="1"
                text="A clear government ID (National ID, driver's licence or passport)"
              />
              <InstructionRow
                number="2"
                text="Three face captures: front, left and right"
              />
              {verificationType === "BUSINESS" && (
                <InstructionRow
                  number="3"
                  text="Business registration certificate, business address and TIN where available"
                />
              )}
            </AppView>

            <AppView
              style={{
                width: "100%",
                flexDirection: "row",
                justifyContent: "space-between",
                marginTop: spacing.lg,
              }}
            >
              <Tip
                icon={require("@/assets/icons/hold-phone.png")}
                text="Hold at eye level"
              />
              <Tip
                icon={require("@/assets/icons/well-lit.png")}
                text="Use good lighting"
              />
              <Tip
                icon={require("@/assets/icons/no-glasses.png")}
                text="No glasses or hats"
              />
            </AppView>
          </View>
        </View>

        {canStart && (
          <Pressable
            onPress={() => setConsent((current) => !current)}
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing.sm,
              padding: spacing.md,
              borderRadius: spacing.sm,
              backgroundColor: colors.backgroundSecondary,
            }}
          >
            <Feather
              name={consent ? "check-square" : "square"}
              size={icons.md}
              color={consent ? colors.primary : colors.iconGray}
            />
            <AppText variant="xs" style={{ flex: 1, color: colors.textGray }}>
              I confirm the information is accurate and consent to WillfindITT
              processing my identity and business documents for verification.
            </AppText>
          </Pressable>
        )}
      </ScrollView>

      <AppView
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          padding: spacing.md,
          paddingBottom: insets.bottom + spacing.md,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <PrimaryButton
          backgroundColor={
            isApproved
              ? colors.success
              : canSubmit
                ? colors.primary
                : colors.border
          }
          titleStyle={{ color: colors.textWhite }}
          title={
            isSubmittingVerification
              ? "Submitting..."
              : isApproved
                ? "Verified"
                : isPending
                  ? "Under review"
                  : verification
                    ? "Resubmit verification"
                    : "Start verification"
          }
          onPress={() => {
            if (!consent) {
              toast.error("Please confirm the consent statement first.");
              return;
            }
            setShowDocumentModal(true);
          }}
          disabled={!canSubmit}
        />
      </AppView>

      <DocumentUploadModal
        visible={showDocumentModal}
        onClose={() => setShowDocumentModal(false)}
        onSuccess={handleDocumentUploadComplete}
        sellerProfileId={sellerProfile.id}
        initialData={identityInitialData}
        existingDocuments={verification?.documents || []}
      />

      <BusinessVerificationModal
        visible={showBusinessModal}
        onClose={() => setShowBusinessModal(false)}
        onSuccess={handleBusinessComplete}
        initialData={businessInitialData}
      />

      <FaceVerificationModal
        visible={showFaceModal}
        onClose={() => {
          setShowFaceModal(false);
          setDocumentData(null);
          setBusinessData(null);
        }}
        onSuccess={handleFaceVerificationComplete}
        requireAllPoses
        countdownSeconds={3}
        allowCameraSwitch
      />
    </AppView>
  );
}

function InstructionRow({ number, text }: { number: string; text: string }) {
  return (
    <AppView style={{ flexDirection: "row", gap: 8 }}>
      <AppText style={{ fontWeight: "700" }}>{number}.</AppText>
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </AppView>
  );
}

function Tip({ icon, text }: { icon: any; text: string }) {
  const { colors, icons, spacing } = useTheme();
  return (
    <View style={{ width: "30%", alignItems: "center", gap: spacing.sm }}>
      <Image
        source={icon}
        contentFit="contain"
        style={{ width: icons.xxl, height: icons.xxl }}
      />
      <AppText
        style={{ textAlign: "center", fontSize: 12, color: colors.textGray }}
      >
        {text}
      </AppText>
    </View>
  );
}

function getStatusTone(status: string | undefined, colors: any) {
  if (status === VerificationStatus.APPROVED) {
    return {
      title: "✓ Verification approved",
      background: colors.successLight,
      color: colors.success,
    };
  }
  if (status === VerificationStatus.REJECTED) {
    return {
      title: "✗ Verification not approved",
      background: colors.errorLight,
      color: colors.error,
    };
  }
  if (status === VerificationStatus.INFO_REQUESTED) {
    return {
      title: "More information needed",
      background: colors.primaryLight,
      color: colors.primary,
    };
  }
  if (status === VerificationStatus.EXPIRED) {
    return {
      title: "Verification expired",
      background: colors.backgroundSecondary,
      color: colors.textGray,
    };
  }
  return {
    title: "⏳ Verification pending",
    background: colors.warningLight,
    color: colors.warning,
  };
}

function getStatusDescription(verification: any) {
  if (verification.status === VerificationStatus.APPROVED) {
    return "Your identity has been verified successfully.";
  }
  if (verification.status === VerificationStatus.REJECTED) {
    return (
      verification.decisionReason ||
      verification.notes ||
      "Your verification was not approved. Update your details and resubmit."
    );
  }
  if (verification.status === VerificationStatus.INFO_REQUESTED) {
    return (
      verification.infoRequestMessage ||
      "The reviewer needs more information. Update the requested details and resubmit."
    );
  }
  if (verification.status === VerificationStatus.EXPIRED) {
    return "Your verification has expired. Submit updated documents to renew it.";
  }
  return "Your verification request is under review. This usually takes 24–72 hours.";
}

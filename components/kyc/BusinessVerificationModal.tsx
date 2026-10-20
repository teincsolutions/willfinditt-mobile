import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import InputField from "@/components/ui/InputField";
import PrimaryButton from "@/components/ui/PrimaryButton";
import TextAreaField from "@/components/ui/TextAreaField";
import { useTheme } from "@/hooks/useTheme";
import { useUploadDocuments } from "@/hooks/useUpload";
import { BusinessDocument, BusinessDocumentType } from "@/types";
import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { toast } from "sonner-native";
import * as Yup from "yup";

interface PickedFile {
  uri: string;
  name: string;
  type: string;
}

interface BusinessVerificationData {
  businessRegistrationNumber: string;
  tin?: string;
  businessAddress: string;
  businessDocuments: BusinessDocument[];
}

interface BusinessVerificationModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (data: BusinessVerificationData) => void;
  initialData?: {
    businessRegistrationNumber?: string | null;
    tin?: string | null;
    businessAddress?: string | null;
    businessDocuments?: BusinessDocument[];
  } | null;
}

const DOCUMENTS: Array<{
  type: BusinessDocumentType;
  label: string;
  required?: boolean;
}> = [
  {
    type: "BUSINESS_REGISTRATION",
    label: "Business registration",
    required: true,
  },
  { type: "BUSINESS_LICENSE", label: "Business licence" },
  { type: "TIN_CERTIFICATE", label: "TIN certificate" },
  { type: "PROOF_OF_ADDRESS", label: "Proof of business address" },
];

const MAX_BYTES = 10 * 1024 * 1024;

const Schema = Yup.object().shape({
  businessRegistrationNumber: Yup.string()
    .trim()
    .required("Business registration number is required"),
  businessAddress: Yup.string().trim().required("Business address is required"),
  tin: Yup.string().trim().optional(),
});

export default function BusinessVerificationModal({
  visible,
  onClose,
  onSuccess,
  initialData,
}: BusinessVerificationModalProps) {
  const { colors, spacing, radius, icons } = useTheme();
  const insets = useSafeAreaInsets();
  const [files, setFiles] = useState<
    Partial<Record<BusinessDocumentType, PickedFile>>
  >({});
  const { mutateAsync: uploadDocuments, isPending } = useUploadDocuments();
  const addressRef = useRef<any>(null);

  const formik = useFormik({
    initialValues: {
      businessRegistrationNumber: initialData?.businessRegistrationNumber || "",
      businessAddress: initialData?.businessAddress || "",
      tin: initialData?.tin || "",
    },
    validationSchema: Schema,
    onSubmit: async (values) => {
      const existing = new Map(
        (initialData?.businessDocuments || []).map((document) => [
          document.type,
          document,
        ]),
      );

      if (
        !files.BUSINESS_REGISTRATION &&
        !existing.has("BUSINESS_REGISTRATION")
      ) {
        toast.error("Upload a business registration certificate");
        return;
      }

      try {
        const businessDocuments: BusinessDocument[] = [];

        for (const document of DOCUMENTS) {
          const file = files[document.type];
          if (file) {
            const formData = new FormData();
            formData.append("documentType", document.type);
            formData.append("documents", {
              uri: file.uri,
              name: file.name,
              type: file.type,
            } as any);
            const response = await uploadDocuments(formData);
            const url = response.urls?.[0];
            if (url) {
              businessDocuments.push({
                type: document.type,
                url,
                label: document.label,
              });
            }
          } else {
            const previous = existing.get(document.type);
            if (previous) businessDocuments.push(previous);
          }
        }

        onSuccess({
          businessRegistrationNumber: values.businessRegistrationNumber,
          businessAddress: values.businessAddress,
          tin: values.tin || undefined,
          businessDocuments,
        });
        setFiles({});
        formik.resetForm();
        onClose();
      } catch (error: any) {
        toast.error(error?.message || "Failed to upload business documents");
      }
    },
  });

  useEffect(() => {
    if (!visible) return;
    formik.setValues({
      businessRegistrationNumber: initialData?.businessRegistrationNumber || "",
      businessAddress: initialData?.businessAddress || "",
      tin: initialData?.tin || "",
    });
    setFiles({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialData]);

  const pickDocument = async (type: BusinessDocumentType) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "application/pdf"],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_BYTES) {
        toast.error("File is larger than 10 MB");
        return;
      }
      setFiles((current) => ({
        ...current,
        [type]: {
          uri: asset.uri,
          name: asset.name || `${type.toLowerCase()}.pdf`,
          type: asset.mimeType || "application/octet-stream",
        },
      }));
    } catch (error) {
      toast.error("Could not select the document");
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <AppView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          paddingTop: insets.top,
        }}
      >
        <AppView
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <AppText variant="xl" style={{ fontWeight: "600" }}>
            Business details
          </AppText>
          <Pressable onPress={onClose}>
            <Feather name="x" size={icons.lg} color={colors.text} />
          </Pressable>
        </AppView>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: spacing.md,
            paddingBottom: insets.bottom + spacing.xxl,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <AppView
            style={{
              padding: spacing.md,
              backgroundColor: colors.backgroundSecondary,
              borderRadius: radius.md,
              marginBottom: spacing.lg,
            }}
          >
            <AppText variant="sm" style={{ color: colors.textGray }}>
              Add your registered business details and documents. Upload JPG,
              PNG or PDF files up to 10 MB each.
            </AppText>
          </AppView>

          <AppView style={{ gap: spacing.md }}>
            <InputField
              label="Business registration number *"
              value={formik.values.businessRegistrationNumber}
              onChangeText={formik.handleChange("businessRegistrationNumber")}
              onBlur={formik.handleBlur("businessRegistrationNumber")}
              error={
                formik.touched.businessRegistrationNumber &&
                formik.errors.businessRegistrationNumber
              }
            />
            <InputField
              label="TIN (optional)"
              value={formik.values.tin}
              onChangeText={formik.handleChange("tin")}
              onBlur={formik.handleBlur("tin")}
            />
            <TextAreaField
              ref={addressRef}
              label="Business address *"
              value={formik.values.businessAddress}
              onChangeText={formik.handleChange("businessAddress")}
              onBlur={formik.handleBlur("businessAddress")}
              numberOfLines={3}
              error={
                formik.touched.businessAddress && formik.errors.businessAddress
              }
            />
          </AppView>

          <AppView style={{ marginTop: spacing.lg, gap: spacing.sm }}>
            {DOCUMENTS.map((document) => {
              const selected = files[document.type];
              const existing = initialData?.businessDocuments?.find(
                (item) => item.type === document.type,
              );
              return (
                <Pressable
                  key={document.type}
                  onPress={() => pickDocument(document.type)}
                  style={{
                    padding: spacing.md,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected
                      ? colors.primaryLight
                      : colors.backgroundSecondary,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                  }}
                >
                  <Feather
                    name={selected || existing ? "check-circle" : "upload"}
                    size={icons.md}
                    color={
                      selected || existing ? colors.success : colors.primary
                    }
                  />
                  <AppView style={{ flex: 1 }}>
                    <AppText variant="sm" style={{ fontWeight: "600" }}>
                      {document.label}
                      {document.required ? " *" : ""}
                    </AppText>
                    <AppText variant="xs" style={{ color: colors.textGray }}>
                      {selected
                        ? selected.name
                        : existing
                          ? "Existing file uploaded"
                          : "Tap to upload"}
                    </AppText>
                  </AppView>
                </Pressable>
              );
            })}
          </AppView>

          <PrimaryButton
            title={isPending ? "Uploading..." : "Continue to face verification"}
            onPress={() => formik.handleSubmit()}
            disabled={isPending}
            style={{ marginTop: spacing.xl }}
          />
          {isPending && (
            <ActivityIndicator
              color={colors.primary}
              style={{ marginTop: spacing.md }}
            />
          )}
        </ScrollView>
      </AppView>
    </Modal>
  );
}

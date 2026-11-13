import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FaceAutoCapture from "@/components/kyc/FaceAutoCapture";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, datingService } from "@/services/communityService";
import {
  DatingPrimaryButton,
  DatingSecondaryButton,
} from "./DatingSetupChrome";

export type DatingCapturedFace = {
  pose: "CENTER" | "LEFT" | "RIGHT";
  uri: string;
};

type FaceTuple = [string, string, string];
type UploadStatus = "pending" | "uploading" | "done" | "error";
type UploadState = {
  status: UploadStatus;
  progress: number;
  error?: string;
};

const POSES = ["CENTER", "LEFT", "RIGHT"] as const;
const POSE_LABELS: Record<(typeof POSES)[number], string> = {
  CENTER: "Front face",
  LEFT: "Left angle",
  RIGHT: "Right angle",
};

const INITIAL_STATE: UploadState = { status: "pending", progress: 0 };

/**
 * Full-screen camera flow for the dating KYC face check. It reuses the
 * app's existing Vision/MLKit face capture, which verifies the pose and
 * automatically takes the front, left and right photos. Uploading happens
 * here so each photo has its own progress and retry action.
 */
export function DatingFaceCaptureModal({
  visible,
  onClose,
  onComplete,
}: {
  visible: boolean;
  onClose: () => void;
  onComplete: (result: { faceKeys: FaceTuple; faceUris: FaceTuple }) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<"capture" | "review">("capture");
  const [captured, setCaptured] = useState<DatingCapturedFace[]>([]);
  const [states, setStates] = useState<UploadState[]>([]);
  const [keys, setKeys] = useState<FaceTuple | null>(null);
  const keysRef = useRef<(string | null)[]>([null, null, null]);
  const abortRefs = useRef<AbortController[]>([]);
  const startedRef = useRef(false);

  const abortAll = useCallback(() => {
    abortRefs.current.forEach((controller) => controller.abort());
    abortRefs.current = [];
  }, []);

  const reset = useCallback(() => {
    abortAll();
    setPhase("capture");
    setCaptured([]);
    setStates([]);
    setKeys(null);
    keysRef.current = [null, null, null];
    startedRef.current = false;
  }, [abortAll]);

  useEffect(() => {
    if (visible) reset();
    else abortAll();
    return abortAll;
  }, [visible, reset, abortAll]);

  const patchState = useCallback(
    (index: number, patch: Partial<UploadState>) => {
      setStates((prev) =>
        prev.map((state, position) =>
          position === index ? { ...state, ...patch } : state
        )
      );
    },
    []
  );

  const uploadOne = useCallback(
    async (index: number, photo: DatingCapturedFace) => {
      const controller = new AbortController();
      abortRefs.current.push(controller);
      patchState(index, { status: "uploading", progress: 0, error: undefined });

      try {
        const { key } = await datingService.uploadKycImage(
          {
            uri: photo.uri,
            mimeType: "image/jpeg",
            fileName: `dating-face-${photo.pose.toLowerCase()}-${Date.now()}.jpg`,
          },
          {
            signal: controller.signal,
            onProgress: (progress) =>
              patchState(index, { status: "uploading", progress }),
          }
        );
        patchState(index, { status: "done", progress: 1 });
        return key;
      } catch (error) {
        if (controller.signal.aborted) return null;
        patchState(index, {
          status: "error",
          progress: 0,
          error: apiErrorMessage(error, "Upload failed. Tap retry."),
        });
        return null;
      } finally {
        abortRefs.current = abortRefs.current.filter(
          (item) => item !== controller
        );
      }
    },
    [patchState]
  );

  const startUpload = useCallback(
    async (photos: DatingCapturedFace[], indices: number[]) => {
      for (const index of indices) {
        const photo = photos[index];
        if (!photo) continue;
        const key = await uploadOne(index, photo);
        if (key) keysRef.current[index] = key;
      }

      if (keysRef.current.every((key): key is string => Boolean(key))) {
        setKeys(keysRef.current as FaceTuple);
      }
    },
    [uploadOne]
  );

  const handleCaptured = useCallback(
    (photos: DatingCapturedFace[]) => {
      if (startedRef.current) return;
      startedRef.current = true;

      const ordered = POSES.map((pose) =>
        photos.find((photo) => photo.pose === pose)
      );
      if (ordered.some((photo) => !photo)) {
        Alert.alert(
          "Face scan incomplete",
          "One of the three angles was not captured. Please run the scan again."
        );
        startedRef.current = false;
        return;
      }

      const orderedPhotos = ordered as DatingCapturedFace[];
      keysRef.current = [null, null, null];
      setCaptured(orderedPhotos);
      setStates(orderedPhotos.map(() => INITIAL_STATE));
      setPhase("review");
      void startUpload(orderedPhotos, [0, 1, 2]);
    },
    [startUpload]
  );

  const retryFailed = () => {
    const failed = states
      .map((state, index) => (state.status === "error" ? index : -1))
      .filter((index) => index >= 0);
    if (failed.length) void startUpload(captured, failed);
  };

  const retryOne = (index: number) => {
    void startUpload(captured, [index]);
  };

  const handleClose = () => {
    const uploading = states.some((state) => state.status === "uploading");
    if (uploading) {
      Alert.alert(
        "Cancel upload?",
        "The photos that are still uploading will be stopped.",
        [
          { text: "Keep uploading", style: "cancel" },
          {
            text: "Cancel upload",
            style: "destructive",
            onPress: () => {
              abortAll();
              onClose();
            },
          },
        ]
      );
      return;
    }

    if (captured.length > 0 && !keys) {
      Alert.alert(
        "Discard photos?",
        "Your captured photos have not been saved yet.",
        [
          { text: "Keep photos", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              reset();
              onClose();
            },
          },
        ]
      );
      return;
    }

    reset();
    onClose();
  };

  const uploadedCount = states.filter(
    (state) => state.status === "done"
  ).length;
  const failedCount = states.filter(
    (state) => state.status === "error"
  ).length;
  const uploading = states.some((state) => state.status === "uploading");
  const ready = Boolean(keys) && uploadedCount === 3;
  const faceUris = captured.map((photo) => photo.uri) as FaceTuple;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={[
            styles.header,
            {
              paddingTop: insets.top + 8,
              backgroundColor: colors.backgroundPrimary,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close face verification"
              hitSlop={8}
              onPress={handleClose}
            >
              <MaterialCommunityIcons
                name="close"
                size={28}
                color={colors.text}
              />
            </Pressable>
            <Text style={[styles.title, { color: colors.text }]}>
              {phase === "capture" ? "Face verification" : "Uploading photos"}
            </Text>
            <View style={{ width: 28 }} />
          </View>
          <Text style={[styles.subtitle, { color: colors.textGray }]}>
            {phase === "capture"
              ? "Keep your face inside the oval. The camera will automatically take your front, left and right photos when your pose is correct."
              : "Each photo uploads separately. Keep this screen open; you can retry any photo that fails."}
          </Text>
        </View>

        {phase === "capture" ? (
          <View style={{ flex: 1 }}>
            <FaceAutoCapture
              onCaptured={handleCaptured}
              countdownSeconds={3}
              allowCameraSwitch
              requireAllPoses
            />
          </View>
        ) : (
          <>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.reviewContent}
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.progressSummary,
                  { backgroundColor: colors.primaryLight },
                ]}
              >
                <MaterialCommunityIcons
                  name={ready ? "check-decagram" : "cloud-upload-outline"}
                  size={22}
                  color={colors.primary}
                />
                <Text style={[styles.progressSummaryText, { color: colors.text }]}>
                  {ready
                    ? "All 3 photos uploaded"
                    : `${uploadedCount} of 3 photos uploaded`}
                </Text>
                {!ready ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : null}
              </View>

              {captured.map((photo, index) => {
                const state = states[index] ?? INITIAL_STATE;
                const color =
                  state.status === "done"
                    ? colors.success
                    : state.status === "error"
                      ? colors.error
                      : colors.primary;
                return (
                  <View
                    key={photo.pose}
                    style={[
                      styles.photoCard,
                      { borderColor: colors.border, backgroundColor: colors.background },
                    ]}
                  >
                    <Image
                      source={{ uri: photo.uri }}
                      style={styles.thumb}
                      contentFit="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <View style={styles.photoTitleRow}>
                        <Text style={[styles.photoTitle, { color: colors.text }]}>
                          {POSE_LABELS[photo.pose]}
                        </Text>
                        <Text style={[styles.photoStatus, { color }]}>
                          {state.status === "done"
                            ? "Uploaded"
                            : state.status === "error"
                              ? "Failed"
                              : state.status === "uploading"
                                ? state.progress > 0
                                  ? `${Math.round(state.progress * 100)}%`
                                  : "Uploading…"
                                : "Waiting…"}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.track,
                          { backgroundColor: colors.backgroundGray },
                        ]}
                      >
                        <View
                          style={[
                            styles.fill,
                            {
                              backgroundColor: color,
                              width: `${
                                state.status === "done"
                                  ? 100
                                  : Math.round(state.progress * 100)
                              }%`,
                            },
                          ]}
                        />
                      </View>

                      {state.status === "error" ? (
                        <View style={styles.errorRow}>
                          <Text
                            numberOfLines={2}
                            style={[styles.errorText, { color: colors.error }]}
                          >
                            {state.error || "Upload failed."}
                          </Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Retry ${POSE_LABELS[photo.pose]}`}
                            onPress={() => retryOne(index)}
                            hitSlop={8}
                          >
                            <Text
                              style={[styles.retryText, { color: colors.primary }]}
                            >
                              Retry
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View
              style={[
                styles.footer,
                {
                  paddingBottom: insets.bottom + 12,
                  backgroundColor: colors.background,
                  borderTopColor: colors.border,
                },
              ]}
            >
              {ready && keys ? (
                <DatingPrimaryButton
                  label="Use These Photos"
                  icon="check"
                  onPress={() =>
                    onComplete({ faceKeys: keys, faceUris })
                  }
                />
              ) : failedCount > 0 ? (
                <DatingPrimaryButton
                  label={
                    failedCount === 3
                      ? "Retry All Uploads"
                      : `Retry ${failedCount} Failed`
                  }
                  icon="refresh"
                  onPress={retryFailed}
                />
              ) : (
                <View style={styles.uploadingRow}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={[styles.uploadingText, { color: colors.text }]}>
                    {uploading ? "Uploading verification photos…" : "Preparing upload…"}
                  </Text>
                </View>
              )}

              <DatingSecondaryButton
                label="Cancel"
                onPress={handleClose}
              />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 18, fontWeight: "800" },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 8,
  },
  reviewContent: {
    padding: 20,
    gap: 12,
  },
  progressSummary: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 2,
  },
  progressSummaryText: { flex: 1, fontSize: 13.5, fontWeight: "800" },
  photoCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  photoTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  photoTitle: { fontSize: 13.5, fontWeight: "800" },
  photoStatus: { fontSize: 11.5, fontWeight: "800" },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 3 },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 7,
  },
  errorText: { flex: 1, fontSize: 11, lineHeight: 15 },
  retryText: { fontSize: 12, fontWeight: "800" },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
  },
  uploadingRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  uploadingText: { fontSize: 14, fontWeight: "700" },
});

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";

export const DATING_SETUP_STEPS = 3;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/dating");
}

export function DatingSetupHeader({
  step,
  onBack = goBack,
}: {
  step: number;
  onBack?: () => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.headerWrap}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={onBack}
          style={({ pressed }) => [
            styles.backButton,
            { opacity: pressed ? 0.55 : 1 },
          ]}
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color={colors.text}
          />
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Dating Setup
        </Text>

        <Text style={[styles.stepLabel, { color: colors.textGray }]}>
          {step} of {DATING_SETUP_STEPS}
        </Text>
      </View>

      <View style={styles.progressRow}>
        {Array.from({ length: DATING_SETUP_STEPS }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressSegment,
              {
                backgroundColor:
                  index < step ? colors.primary : colors.backgroundGray,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export function DatingStepShell({
  step,
  children,
  footer,
  onBack,
  contentStyle,
}: {
  step: number;
  children: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop: insets.top + 6 }}>
        <DatingSetupHeader step={step} onBack={onBack} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: footer ? 24 : insets.bottom + 32 },
            contentStyle,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>

        {footer ? (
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
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

export function DatingStepIntro({
  icon,
  title,
  description,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  title: string;
  description: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.introRow}>
      <View style={[styles.introIcon, { backgroundColor: colors.primaryLight }]}>
        <MaterialCommunityIcons name={icon} size={34} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.introTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.introText, { color: colors.textGray }]}>
          {description}
        </Text>
      </View>
    </View>
  );
}

export function DatingPrimaryButton({
  label,
  icon,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const blocked = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!blocked, busy: !!loading }}
      onPress={onPress}
      disabled={blocked}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: colors.primary,
          opacity: blocked ? 0.55 : pressed ? 0.88 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={22} color="#fff" />
          ) : null}
          <Text style={styles.primaryButtonText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function DatingSecondaryButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.secondaryButton,
        {
          borderColor: colors.border,
          backgroundColor: colors.background,
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color={colors.text}
        />
      ) : null}
      <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerWrap: { paddingHorizontal: 20 },
  headerRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    marginLeft: -8,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  stepLabel: {
    width: 52,
    textAlign: "right",
    fontSize: 13,
    fontWeight: "600",
  },
  progressRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  introRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 24,
  },
  introIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  introTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginTop: 2,
  },
  introText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  primaryButton: {
    minHeight: 56,
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { fontSize: 14, fontWeight: "700" },
});

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import type { DatingKycState, DatingMyProfile } from "@/types/community";
import { DatingPrimaryButton } from "./DatingSetupChrome";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const STATUS_LABELS: Record<string, string> = {
  PENDING: "In review",
  INFO_REQUESTED: "More info needed",
  APPROVED: "Verified",
  REJECTED: "Action needed",
  PENDING_REVIEW: "In review",
  ACTIVE: "Active",
  HIDDEN: "Hidden",
  SUSPENDED: "Suspended",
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

function ProfileDetailRow({
  icon,
  label,
  value,
  onPress,
  topBorder,
}: {
  icon: IconName;
  label: string;
  value?: string | null;
  onPress: () => void;
  topBorder?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || "not set"}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.detailRow,
        topBorder && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={21} color={colors.textGray} />
      <Text style={[styles.detailLabel, { color: colors.text }]}>{label}</Text>
      <Text
        numberOfLines={1}
        style={[
          styles.detailValue,
          { color: value ? colors.text : colors.textGray },
        ]}
      >
        {value || "Not set"}
      </Text>
      <MaterialCommunityIcons
        name="chevron-right"
        size={22}
        color={colors.textLightGray}
      />
    </Pressable>
  );
}

function NumberBadge({
  number,
  done,
  active,
}: {
  number: number;
  done: boolean;
  active: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.numberBadge,
        {
          backgroundColor: done || active ? colors.primary : colors.background,
          borderColor: done || active ? colors.primary : colors.border,
        },
      ]}
    >
      {done ? (
        <MaterialCommunityIcons name="check" size={18} color="#fff" />
      ) : (
        <Text
          style={[
            styles.numberText,
            { color: active ? "#fff" : colors.textGray },
          ]}
        >
          {number}
        </Text>
      )}
    </View>
  );
}

function SetupStep({
  number,
  title,
  description,
  buttonLabel,
  active,
  done,
  last,
  onPress,
}: {
  number: number;
  title: string;
  description: string;
  buttonLabel: string;
  active: boolean;
  done: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.stepRow}>
      <View style={styles.timelineColumn}>
        <NumberBadge number={number} done={done} active={active} />
        {!last ? (
          <View
            style={[
              styles.timelineLine,
              { backgroundColor: done ? colors.primary : colors.border },
            ]}
          />
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${buttonLabel}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.stepCard,
          active && {
            borderColor: colors.primary,
            backgroundColor: colors.primaryLight,
          },
          !active && { borderColor: "transparent" },
          { opacity: pressed ? 0.75 : 1 },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.stepTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.stepDescription, { color: colors.textGray }]}>
            {description}
          </Text>
        </View>
        <View
          style={[
            styles.stepAction,
            active
              ? { backgroundColor: colors.primary, borderColor: colors.primary }
              : { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.stepActionText,
              { color: active ? "#fff" : colors.text },
            ]}
          >
            {buttonLabel}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

export function DatingSetupOverview({
  kyc,
  profile,
  onRefresh,
  refreshing,
}: {
  kyc: DatingKycState | null;
  profile: DatingMyProfile | null;
  onRefresh: () => void;
  refreshing?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const kycNeedsAction =
    kyc?.status === "REJECTED" || kyc?.status === "INFO_REQUESTED";
  const kycDone = Boolean(kyc) && !kycNeedsAction;
  // A public photo is required, so an existing profile without one still
  // counts as incomplete setup.
  const profileDone = Boolean(profile?.photoUrl);
  const activeStep: 1 | 2 | 3 | null = !kycDone
    ? 1
    : !profileDone
      ? 3
      : null;
  const hasPendingReview =
    kyc?.status === "PENDING" || profile?.status === "PENDING_REVIEW";

  const nextRoute = !kycDone
    ? "/dating-setup/identity"
    : !profileDone
      ? "/dating-setup/profile"
      : null;

  const reviewerNote = kyc?.infoRequestMessage || kyc?.decisionReason;

  const open = (route: string) => router.push(route as never);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 8,
          paddingBottom: 120 + insets.bottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => router.navigate("/")}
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
          <Text style={[styles.topTitle, { color: colors.text }]}>
            Dating Setup
          </Text>
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={26}
            color={colors.primary}
          />
        </View>

        <View
          style={[styles.hero, { backgroundColor: colors.primaryLight }]}
        >
          <View style={{ flex: 1, paddingRight: 6 }}>
            <Text style={[styles.heroEyebrow, { color: colors.primary }]}>
              REQUIRED SETUP
            </Text>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              Complete your dating setup
            </Text>
            <Text style={[styles.heroText, { color: colors.textGray }]}>
              Verify your identity and create a private dating profile to start
              meeting people.
            </Text>
          </View>

          <View style={styles.illustration}>
            <View
              style={[
                styles.photoCard,
                styles.photoLeft,
                { backgroundColor: "#F7D2C0", borderColor: colors.background },
              ]}
            >
              <MaterialCommunityIcons
                name="account"
                size={46}
                color="#C2603B"
              />
            </View>
            <View
              style={[
                styles.photoCard,
                styles.photoRight,
                { backgroundColor: "#F1C7B4", borderColor: colors.background },
              ]}
            >
              <MaterialCommunityIcons
                name="account"
                size={46}
                color="#9B4A31"
              />
            </View>
            <View
              style={[styles.heartBadge, { backgroundColor: colors.primary }]}
            >
              <MaterialCommunityIcons name="heart" size={19} color="#fff" />
            </View>
          </View>
        </View>

        {(hasPendingReview || kycNeedsAction || kyc?.status === "APPROVED") && (
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: kycNeedsAction
                  ? colors.errorLight
                  : colors.warningLight,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={
                kycNeedsAction
                  ? "alert-circle-outline"
                  : kyc?.status === "APPROVED"
                    ? "shield-check-outline"
                    : "clock-outline"
              }
              size={20}
              color={kycNeedsAction ? colors.error : colors.warning}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.statusTitle, { color: colors.text }]}>
                {kycNeedsAction
                  ? "Verification needs your attention"
                  : kyc?.status === "APPROVED"
                    ? "Identity verified"
                    : "Your setup is in review"}
              </Text>
              <Text style={[styles.statusText, { color: colors.textGray }]}>
                {kycNeedsAction
                  ? reviewerNote ||
                    "Please resubmit your ID and three verification photos."
                  : kyc?.status === "APPROVED"
                    ? profile
                      ? "Your dating profile is being reviewed. You'll be able to browse once it is approved."
                      : "Finish your dating profile to complete the setup."
                    : "We'll activate your profile as soon as verification and review are complete."}
              </Text>
            </View>
            {kyc?.status ? (
              <Text style={[styles.statusPill, { color: colors.primary }]}>
                {STATUS_LABELS[kyc.status] || kyc.status}
              </Text>
            ) : null}
          </View>
        )}

        <View style={styles.steps}>
          <SetupStep
            number={1}
            title="Verify your identity"
            description="Add a government-issued ID to confirm your identity."
            buttonLabel={kycDone ? "Completed" : "Upload ID"}
            active={activeStep === 1}
            done={kycDone}
            onPress={() => open("/dating-setup/identity")}
          />
          <SetupStep
            number={2}
            title="Take verification photos"
            description="Add 3 face photos from different angles (for liveness check)."
            buttonLabel={kycDone ? "Completed" : "Take Photos"}
            active={false}
            done={kycDone}
            onPress={() => open("/dating-setup/photos")}
          />
          <SetupStep
            number={3}
            title="Create your dating profile"
            description="Add your dating details, photo and a short intro."
            buttonLabel={profile ? "Edit Profile" : "Set Up Profile"}
            active={activeStep === 3}
            done={profileDone}
            last
            onPress={() => open("/dating-setup/profile")}
          />
        </View>

        <View
          style={[styles.privacy, { backgroundColor: colors.backgroundGray }]}
        >
          <MaterialCommunityIcons
            name="lock-outline"
            size={25}
            color={colors.textGray}
          />
          <Text style={[styles.privacyText, { color: colors.textGray }]}>
            Your information is private and secure. Verification photos are kept
            in a private vault, not shown to other users, and automatically
            deleted 30 days after review.
          </Text>
        </View>

        <View
          style={[
            styles.detailsCard,
            {
              borderColor: colors.primary + "55",
              backgroundColor: colors.primaryLight + "66",
            },
          ]}
        >
          <View style={styles.detailsHeader}>
            <View
              style={[
                styles.detailsIcon,
                { backgroundColor: colors.primaryLight },
              ]}
            >
              <MaterialCommunityIcons
                name="account-outline"
                size={26}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.detailsTitle, { color: colors.text }]}>
                Your dating profile details
              </Text>
              <Text style={[styles.detailsSubtitle, { color: colors.textGray }]}>
                {"We'll use this to create your profile after verification."}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.detailsRows,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <ProfileDetailRow
              icon="account-outline"
              label="Dating nickname"
              value={profile?.nickname}
              onPress={() => open("/dating-setup/profile")}
            />
            <ProfileDetailRow
              icon="cake-variant-outline"
              label="Year of birth"
              value={profile?.birthYear ? String(profile.birthYear) : null}
              onPress={() => open("/dating-setup/profile")}
              topBorder
            />
            <ProfileDetailRow
              icon={profile?.gender === "WOMAN" ? "gender-female" : "gender-male"}
              label="I am a"
              value={
                profile?.gender === "WOMAN"
                  ? "Woman"
                  : profile?.gender === "MAN"
                    ? "Man"
                    : null
              }
              onPress={() => open("/dating-setup/profile")}
              topBorder
            />
            <ProfileDetailRow
              icon="heart-outline"
              label="Looking for"
              value={
                profile?.lookingFor === "WOMAN"
                  ? "Woman"
                  : profile?.lookingFor === "MAN"
                    ? "Man"
                    : profile?.lookingFor === "ANYONE"
                      ? "Anyone"
                      : null
              }
              onPress={() => open("/dating-setup/profile")}
              topBorder
            />
            <ProfileDetailRow
              icon="map-marker-outline"
              label="City (optional)"
              value={profile?.city?.name}
              onPress={() => open("/dating-setup/profile")}
              topBorder
            />
          </View>
        </View>

        <DatingPrimaryButton
          label={
            nextRoute
              ? activeStep === 3
                ? profile
                  ? "Finish Dating Profile"
                  : "Create Dating Profile"
                : "Start Setup"
              : "Refresh Verification Status"
          }
          icon={
            nextRoute
              ? "arrow-right"
              : "refresh"
          }
          onPress={() => {
            if (nextRoute) open(nextRoute);
            else onRefresh();
          }}
          loading={nextRoute ? false : refreshing}
        />

        {kyc?.submittedAt ? (
          <Text style={[styles.submitted, { color: colors.textLightGray }]}>
            Last submitted {formatDate(kyc.submittedAt)}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  backButton: {
    width: 40,
    height: 40,
    marginLeft: -8,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  topTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  hero: {
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 170,
    overflow: "hidden",
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
    lineHeight: 25,
  },
  heroText: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  illustration: {
    width: 122,
    height: 128,
    alignItems: "center",
    justifyContent: "center",
  },
  photoCard: {
    position: "absolute",
    width: 70,
    height: 88,
    borderRadius: 12,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 12,
  },
  photoLeft: { left: 0, top: 10, transform: [{ rotate: "-9deg" }] },
  photoRight: { right: 0, top: 0, transform: [{ rotate: "8deg" }] },
  heartBadge: {
    position: "absolute",
    bottom: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  statusBanner: {
    marginTop: 14,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  statusTitle: { fontSize: 13, fontWeight: "800" },
  statusText: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  statusPill: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 2,
  },
  steps: { marginTop: 20 },
  stepRow: { flexDirection: "row", alignItems: "stretch" },
  timelineColumn: { width: 42, alignItems: "center" },
  numberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  numberText: { fontSize: 13, fontWeight: "800" },
  timelineLine: { width: 1.5, flex: 1, minHeight: 28, marginVertical: 2 },
  stepCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 10,
  },
  stepTitle: { fontSize: 16, fontWeight: "800" },
  stepDescription: {
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
    maxWidth: 230,
  },
  stepAction: {
    minHeight: 38,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepActionText: { fontSize: 12.5, fontWeight: "800" },
  privacy: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginTop: 6,
    marginBottom: 16,
  },
  privacyText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  detailsCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    marginBottom: 18,
  },
  detailsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 2,
    paddingBottom: 12,
  },
  detailsIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  detailsTitle: { fontSize: 16, fontWeight: "800" },
  detailsSubtitle: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  detailsRows: { borderRadius: 13, borderWidth: 1, overflow: "hidden" },
  detailRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 13,
  },
  detailLabel: { fontSize: 14, flexShrink: 1 },
  detailValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "700",
  },
  submitted: {
    textAlign: "center",
    fontSize: 11,
    marginTop: 12,
  },
});

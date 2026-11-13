import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { Image } from "expo-image";
import { router } from "expo-router";
import {
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChoiceChips } from "@/components/community/FormField";
import { CityPickerField } from "@/components/community/CityPickerField";
import { DatingHubSection } from "@/components/community/DatingHubSection";
import { promptLogin } from "@/components/community/ContactButtons";
import { SectionGate } from "@/components/community/SectionGate";
import { DatingSetupOverview } from "@/components/dating/DatingSetupOverview";
import { BottomNav } from "@/components/navigation/BottomNav";
import { useAuth } from "@/hooks/useAuth";
import { useMyDatingKyc, useMyDatingProfile } from "@/hooks/useCommunity";
import { useNotificationCount } from "@/hooks/useOneNightNotifications";
import { useTheme } from "@/hooks/useTheme";
import type { CityRef, DatingLookingFor } from "@/types/community";
import { mmkvStorage } from "@/utils/mmkvStorage";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "D";

function DatingHeader({
  title = "Dating",
  subtitle = "Verified, private introductions",
  right,
  children,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: colors.backgroundPrimary,
          paddingTop: insets.top + 8,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.heartWrap, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="heart" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.textGray }]}>
            {subtitle}
          </Text>
        </View>
        {right ?? (
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={22}
            color={colors.primary}
          />
        )}
      </View>
      {children ? <View style={{ marginTop: 10 }}>{children}</View> : null}
    </View>
  );
}

function DatingAvatar({
  photoUrl,
  fallback,
  verified,
  onPress,
}: {
  photoUrl?: string | null;
  fallback: string;
  verified: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        verified ? "Open your verified dating profile" : "Open your dating profile"
      }
      onPress={onPress}
      style={[
        styles.avatar,
        { borderColor: colors.primary, backgroundColor: colors.primaryLight },
      ]}
    >
      {photoUrl ? (
        <Image
          source={{ uri: photoUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : (
        <Text style={[styles.avatarText, { color: colors.primary }]}>
          {fallback}
        </Text>
      )}
      <View
        style={[
          styles.avatarBadge,
          {
            backgroundColor: verified ? colors.success : colors.error,
            borderColor: colors.backgroundPrimary,
          },
        ]}
      >
        {verified ? (
          <MaterialCommunityIcons name="check" size={10} color="#fff" />
        ) : null}
      </View>
    </Pressable>
  );
}

function SignInGate() {
  const { colors } = useTheme();
  return (
    <View style={styles.gate}>
      <View style={[styles.gateIcon, { backgroundColor: colors.primaryLight }]}>
        <MaterialCommunityIcons
          name="lock-outline"
          size={30}
          color={colors.primary}
        />
      </View>
      <Text style={[styles.gateTitle, { color: colors.text }]}>
        Sign in to see Dating
      </Text>
      <Text style={[styles.gateText, { color: colors.textGray }]}>
        Dating is private and available only to signed-in, verified members.
        Sign in to check your profile.
      </Text>
      <Pressable
        onPress={promptLogin}
        style={[styles.gateButton, { backgroundColor: colors.primary }]}
      >
        <Text style={styles.gateButtonText}>Sign in</Text>
      </Pressable>
    </View>
  );
}

export default function DatingDrawerScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, user } = useAuth();
  const kycQuery = useMyDatingKyc(isAuthenticated);
  const profileQuery = useMyDatingProfile(isAuthenticated);
  const refetchKyc = useRef(kycQuery.refetch);
  refetchKyc.current = kycQuery.refetch;
  const refetchProfile = useRef(profileQuery.refetch);
  refetchProfile.current = profileQuery.refetch;
  const deviceToken = mmkvStorage.getItem("fcm_token");
  const { unreadCount } = useNotificationCount(user?.id, deviceToken);
  const [datingCity, setDatingCity] = useState<CityRef | null>(null);
  const [showPreferences, setShowPreferences] = useState(false);
  const [showMe, setShowMe] = useState<DatingLookingFor | null>(null);

  // Approval happens on the backend. Refresh whenever the tab regains focus
  // so a newly approved profile unlocks messaging without a manual reload.
  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void refetchKyc.current();
        void refetchProfile.current();
      }
    }, [isAuthenticated])
  );

  const kyc = kycQuery.data ?? null;
  const profile = profileQuery.data ?? null;
  const effectiveShowMe: DatingLookingFor =
    showMe ?? profile?.lookingFor ?? "ANYONE";

  // Submitted profiles can browse while they wait for review. Messaging and
  // posting only unlock once both the profile and identity check are approved.
  const kycAllowsBrowsing =
    Boolean(kyc) &&
    kyc?.status !== "REJECTED" &&
    (kyc?.status !== "APPROVED" || kyc?.isAdult === true);
  const canBrowse =
    isAuthenticated &&
    Boolean(profile) &&
    kycAllowsBrowsing &&
    profile?.status !== "REJECTED" &&
    profile?.status !== "SUSPENDED";
  const canInteract =
    canBrowse &&
    (profile?.status === "ACTIVE" || profile?.status === "HIDDEN") &&
    kyc?.status === "APPROVED";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SectionGate section="dating" showWhileLoading>
        {() => {
          if (!isAuthenticated) {
            return (
              <>
                <DatingHeader />
                <SignInGate />
              </>
            );
          }

          if (kycQuery.isLoading || profileQuery.isLoading) {
            return (
              <>
                <DatingHeader />
                <View style={styles.loading}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              </>
            );
          }

          if (kycQuery.isError || profileQuery.isError) {
            return (
              <>
                <DatingHeader />
                <View style={styles.gate}>
                  <View
                    style={[
                      styles.gateIcon,
                      { backgroundColor: colors.backgroundGray },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="cloud-alert-outline"
                      size={30}
                      color={colors.textGray}
                    />
                  </View>
                  <Text style={[styles.gateTitle, { color: colors.text }]}>
                    Could not load Dating
                  </Text>
                  <Text style={[styles.gateText, { color: colors.textGray }]}>
                    Check your connection and try again.
                  </Text>
                  <Pressable
                    onPress={() => {
                      void kycQuery.refetch();
                      void profileQuery.refetch();
                    }}
                    style={[
                      styles.gateButton,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text style={styles.gateButtonText}>Try again</Text>
                  </Pressable>
                </View>
              </>
            );
          }

          if (!canBrowse || !profile) {
            return (
              <DatingSetupOverview
                kyc={kyc}
                profile={profile}
                onRefresh={() => {
                  void kycQuery.refetch();
                  void profileQuery.refetch();
                }}
                refreshing={kycQuery.isFetching || profileQuery.isFetching}
              />
            );
          }

          return (
            <>
              <DatingHeader
                right={
                  <View style={styles.headerActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Notifications"
                      onPress={() => router.push("/notifications")}
                      style={[
                        styles.bell,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="bell-outline"
                        size={21}
                        color={colors.text}
                      />
                      {unreadCount > 0 ? (
                        <View
                          style={[
                            styles.bellDot,
                            { backgroundColor: colors.primary },
                          ]}
                        />
                      ) : null}
                    </Pressable>
                    <DatingAvatar
                      photoUrl={profile.photoUrl}
                      fallback={initials(profile.nickname)}
                      verified={Boolean(profile.verified)}
                      onPress={() => router.push("/dating-profile")}
                    />
                  </View>
                }
              >
                <View style={styles.pillsRow}>
                  <CityPickerField
                    value={datingCity}
                    onChange={setDatingCity}
                    variant="compact"
                  />
                  <Pressable
                    onPress={() => setShowPreferences(true)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="tune-variant"
                      size={14}
                      color={colors.primary}
                    />
                    <Text style={[styles.pillText, { color: colors.text }]}>
                      Preferences
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push("/dating-profile")}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="account-outline"
                      size={14}
                      color={colors.primary}
                    />
                    <Text style={[styles.pillText, { color: colors.text }]}>
                      Your profile
                    </Text>
                  </Pressable>
                </View>
              </DatingHeader>

              <View style={{ flex: 1 }}>
                <DatingHubSection
                  profile={profile}
                  city={datingCity}
                  showMe={effectiveShowMe}
                  canInteract={canInteract}
                  bottomPadding={120 + insets.bottom}
                />
              </View>
            </>
          );
        }}
      </SectionGate>

      <Modal
        visible={showPreferences}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPreferences(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowPreferences(false)}
        >
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.background,
                paddingBottom: insets.bottom + 20,
              },
            ]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              Preferences
            </Text>
            <Text style={[styles.sheetSub, { color: colors.textGray }]}>
              Choose who you would like to see in Discover.
            </Text>
            <Text style={[styles.sheetLabel, { color: colors.text }]}>
              Show me
            </Text>
            <ChoiceChips
              options={[
                { value: "WOMAN" as const, label: "Women" },
                { value: "MAN" as const, label: "Men" },
                { value: "ANYONE" as const, label: "Everyone" },
              ]}
              value={effectiveShowMe}
              onChange={(value) => {
                setShowMe(value);
                setShowPreferences(false);
              }}
            />
            <Text style={[styles.sheetNote, { color: colors.textGray }]}>
              This changes Discover only. Your saved profile preference stays
              the same.
            </Text>
          </Pressable>
        </Pressable>
      </Modal>

      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heartWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bellDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "nowrap",
  },
  pill: {
    flexShrink: 1,
    minHeight: 32,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  pillText: { fontSize: 11.5, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 20, fontWeight: "800" },
  sheetSub: { fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 18 },
  sheetLabel: { fontSize: 13, fontWeight: "800", marginBottom: 8 },
  sheetNote: { fontSize: 11.5, lineHeight: 16 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 1 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 15, fontWeight: "800" },
  avatarBadge: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  gate: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 80,
  },
  gateIcon: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  gateTitle: { fontSize: 21, fontWeight: "800", textAlign: "center" },
  gateText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 330,
  },
  gateButton: {
    marginTop: 20,
    borderRadius: 13,
    paddingHorizontal: 26,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  gateButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});

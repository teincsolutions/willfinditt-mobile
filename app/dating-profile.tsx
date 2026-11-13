import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Redirect, router } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { toast } from "sonner-native";
import { Header } from "@/components/ui/Header";
import { useAuth } from "@/hooks/useAuth";
import {
  useMyDatingKyc,
  useMyDatingProfile,
  useMyKey,
} from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage, datingService } from "@/services/communityService";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "D";

const statusLabel = (status?: string) => {
  if (status === "PENDING_REVIEW") return "In review";
  if (status === "HIDDEN") return "Hidden";
  if (status === "REJECTED") return "Not approved";
  if (status === "SUSPENDED") return "Unavailable";
  return "Visible";
};

export default function DatingProfileScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const myKey = useMyKey();
  const profileQuery = useMyDatingProfile(isAuthenticated);
  const kycQuery = useMyDatingKyc(isAuthenticated);
  const profile = profileQuery.data ?? null;
  const kyc = kycQuery.data ?? null;

  if (!isAuthenticated) return <Redirect href={"/dating" as never} />;

  const remove = () => {
    Alert.alert(
      "Delete dating profile?",
      "Your dating profile, photo and posts will be removed. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await datingService.deleteProfile();
              await queryClient.invalidateQueries({
                queryKey: [...myKey, "dating-profile"],
              });
              toast.success("Dating profile deleted");
              router.replace("/dating");
            } catch (error) {
              Alert.alert(
                "Could not delete profile",
                apiErrorMessage(error, "Please try again.")
              );
            }
          },
        },
      ]
    );
  };

  if (profileQuery.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Header title="My profile" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!profile) {
    return <Redirect href={"/dating" as never} />;
  }

  const verified = Boolean(profile.verified);
  const status = statusLabel(profile.status);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header title="My profile" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              shadowColor: colors.text,
            },
          ]}
        >
          <View style={styles.top}>
            <View style={[styles.photo, { backgroundColor: colors.primaryLight }]}>
              {profile.photoUrl ? (
                <Image
                  source={{ uri: profile.photoUrl }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              ) : (
                <Text style={[styles.initials, { color: colors.primary }]}>
                  {initials(profile.nickname)}
                </Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.name, { color: colors.text }]}>
                {profile.nickname}, {profile.age}
              </Text>
              <Text style={[styles.meta, { color: colors.textGray }]}>
                {profile.gender === "WOMAN" ? "Woman" : "Man"}
                {profile.city?.name ? ` · ${profile.city.name}` : ""}
              </Text>
              <View style={styles.badges}>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: verified
                        ? colors.successLight
                        : colors.errorLight,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={verified ? "check-decagram" : "alert-circle-outline"}
                    size={14}
                    color={verified ? colors.success : colors.error}
                  />
                  <Text
                    style={[
                      styles.badgeText,
                      { color: verified ? colors.success : colors.error },
                    ]}
                  >
                    {verified ? "Verified" : "Not verified"}
                  </Text>
                </View>
                <View
                  style={[styles.badge, { backgroundColor: colors.backgroundGray }]}
                >
                  <Text style={[styles.badgeText, { color: colors.textGray }]}>
                    {status}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textGray }]}>About me</Text>
            <Text style={[styles.value, { color: colors.text }]}>
              {profile.about || "Add a short introduction to your profile."}
            </Text>
          </View>
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textGray }]}>
              Looking for
            </Text>
            <Text style={[styles.value, { color: colors.text }]}>
              {profile.lookingFor === "WOMAN"
                ? "A woman"
                : profile.lookingFor === "MAN"
                  ? "A man"
                  : "Anyone"}
            </Text>
          </View>
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textGray }]}>City</Text>
            <Text style={[styles.value, { color: colors.text }]}>
              {profile.city?.name || "Add your city"}
            </Text>
          </View>

          {profile.status === "PENDING_REVIEW" ? (
            <View style={[styles.notice, { backgroundColor: colors.warningLight }]}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={19}
                color={colors.warning}
              />
              <Text style={[styles.noticeText, { color: colors.text }]}>
                Your profile is being reviewed. You can browse other members
                while you wait.
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => router.push("/dating-setup/profile")}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.primary },
            ]}
          >
            <MaterialCommunityIcons name="pencil-outline" size={18} color="#fff" />
            <Text style={styles.primaryButtonText}>Edit profile</Text>
          </Pressable>
          <Text style={[styles.hint, { color: colors.textGray }]}>
            Profile changes are reviewed before they go live.
          </Text>

          <Pressable onPress={remove} style={styles.deleteButton}>
            <Text style={[styles.deleteText, { color: colors.error }]}>
              Delete dating profile
            </Text>
          </Pressable>
        </View>

        {kyc?.status === "INFO_REQUESTED" || kyc?.status === "REJECTED" ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.noticeTitle, { color: colors.text }]}>
              Profile verification needs attention
            </Text>
            <Text style={[styles.noticeText, { color: colors.textGray }]}>
              {kyc.infoRequestMessage ||
                kyc.decisionReason ||
                "Open your profile setup to review your verification."}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 14 },
  photo: {
    width: 88,
    height: 88,
    borderRadius: 24,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontSize: 28, fontWeight: "800" },
  name: { fontSize: 22, fontWeight: "800", letterSpacing: -0.2 },
  meta: { fontSize: 13, marginTop: 3 },
  badges: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 8 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10.5, fontWeight: "800" },
  section: { marginTop: 18 },
  label: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  value: { fontSize: 14.5, lineHeight: 21 },
  notice: {
    marginTop: 18,
    borderRadius: 13,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  noticeTitle: { fontSize: 15, fontWeight: "800" },
  noticeText: { fontSize: 12.5, lineHeight: 18, marginTop: 3, flex: 1 },
  primaryButton: {
    marginTop: 20,
    minHeight: 50,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  primaryButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  hint: { fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 7 },
  deleteButton: { marginTop: 18, paddingVertical: 6, alignItems: "center" },
  deleteText: { fontSize: 13, fontWeight: "700" },
});

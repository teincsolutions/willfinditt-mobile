import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DatingHubSection } from "@/components/community/DatingHubSection";
import { SectionGate } from "@/components/community/SectionGate";
import { promptLogin } from "@/components/community/ContactButtons";
import { DatingSetupOverview } from "@/components/dating/DatingSetupOverview";
import { BottomNav } from "@/components/navigation/BottomNav";
import { useAuth } from "@/hooks/useAuth";
import { useMyDatingKyc, useMyDatingProfile } from "@/hooks/useCommunity";
import { useTheme } from "@/hooks/useTheme";

function DatingHeader({
  title = "Dating",
  subtitle = "Verified, private introductions",
  onBack,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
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
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={onBack}
          style={{ marginLeft: -8 }}
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color={colors.text}
          />
        </Pressable>
      ) : (
        <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="heart" size={22} color={colors.primary} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: colors.textGray }]}>
          {subtitle}
        </Text>
      </View>
      <MaterialCommunityIcons
        name="shield-check-outline"
        size={22}
        color={colors.primary}
      />
    </View>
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
        Dating is private and available only to signed-in, ID-verified members.
        Sign in to check your verification status.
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
  const { isAuthenticated } = useAuth();
  const kycQuery = useMyDatingKyc(isAuthenticated);
  const profileQuery = useMyDatingProfile(isAuthenticated);
  const refetchKyc = useRef(kycQuery.refetch);
  refetchKyc.current = kycQuery.refetch;
  const refetchProfile = useRef(profileQuery.refetch);
  refetchProfile.current = profileQuery.refetch;

  // Approval happens on the backend. Refresh whenever the tab regains focus
  // so the setup screen flips to the dating listing without a manual reload.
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
  const isVerifiedAndActive =
    isAuthenticated &&
    kyc?.status === "APPROVED" &&
    Boolean(profile?.photoUrl) &&
    (profile?.status === "ACTIVE" || profile?.status === "HIDDEN");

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
                    Could not load your dating setup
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

          if (!isVerifiedAndActive) {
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
              <DatingHeader />
              <ScrollView
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingTop: 4,
                  paddingBottom: 120 + insets.bottom,
                }}
                showsVerticalScrollIndicator={false}
              >
                <DatingHubSection />
              </ScrollView>
            </>
          );
        }}
      </SectionGate>

      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 1 },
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

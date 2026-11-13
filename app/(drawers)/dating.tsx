import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DatingHubSection } from "@/components/community/DatingHubSection";
import { SectionGate } from "@/components/community/SectionGate";
import { promptLogin } from "@/components/community/ContactButtons";
import { BottomNav } from "@/components/navigation/BottomNav";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";

export default function DatingDrawerScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();

  return (
    <View style={{ flex: 1, backgroundColor: colors.backgroundPrimary }}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.backgroundPrimary,
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="heart" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { color: colors.text }]}>Dating</Text>
          <Text style={[styles.subtitle, { color: colors.textGray }]}>
            Verified, private introductions
          </Text>
        </View>
        <MaterialCommunityIcons
          name="shield-check-outline"
          size={22}
          color={colors.primary}
        />
      </View>

      <SectionGate section="dating">
        {() =>
          !isAuthenticated ? (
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
                Dating is private and available only to signed-in, ID-verified
                members. Sign in to check your verification status.
              </Text>
              <Pressable
                onPress={promptLogin}
                style={[styles.gateButton, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.gateButtonText}>Sign in</Text>
              </Pressable>
            </View>
          ) : (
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
          )
        }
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

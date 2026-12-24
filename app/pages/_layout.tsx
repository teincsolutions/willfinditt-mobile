import { BackButton } from "@/components/ui/BackButton";
import { useTheme } from "@/contexts/ThemeContext";
import { Stack } from "expo-router";

export default function PageLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerLeft: () => <BackButton />,
        // The pages use the theme's text colour. Without these, the screen
        // stays light in dark mode, so the text was white on near-white.
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
      }}
    >
      <Stack.Screen name="about-us" options={{ title: "About Us" }} />
      <Stack.Screen
        name="privacy-policy"
        options={{ title: "Privacy Policy" }}
      />
      <Stack.Screen name="seller-policy" options={{ title: "Seller Policy" }} />
      <Stack.Screen name="terms" options={{ title: "Terms & Conditions" }} />
    </Stack>
  );
}

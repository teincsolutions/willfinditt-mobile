import { ReactNode, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { router } from "expo-router";
import { toast } from "sonner-native";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { apiErrorMessage } from "@/services/communityService";

/** Same prompt the drawer uses for signed-out users. */
export function promptLogin() {
  Alert.alert("Login", "Please log in to continue.", [
    { text: "Cancel", style: "cancel" },
    { text: "Log in", onPress: () => router.push("/(auth)/login") },
  ]);
}

export function ChatButton({
  startChat,
  disabled,
  label = "Message",
  icon,
  style,
}: {
  startChat: () => Promise<{ chatId: string }>;
  disabled?: boolean;
  label?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const [busy, setBusy] = useState(false);

  return (
    <Pressable
      disabled={disabled || busy}
      onPress={async () => {
        if (!isAuthenticated) return promptLogin();
        setBusy(true);
        try {
          const { chatId } = await startChat();
          router.push({ pathname: "/chats/[chatId]", params: { chatId } });
        } catch (error) {
          toast.error(apiErrorMessage(error, "Could not open the chat"));
        } finally {
          setBusy(false);
        }
      }}
      style={[
        styles.button,
        { backgroundColor: colors.primary, opacity: disabled || busy ? 0.6 : 1 },
        style,
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={styles.buttonText}>{busy ? "Opening…" : label}</Text>
    </Pressable>
  );
}

/** Lost & Found phone: hidden until an explicit tap (signed-in only). */
export function RevealPhoneButton({ reveal }: { reveal: () => Promise<string> }) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Pressable
      disabled={busy}
      onPress={async () => {
        if (phone) {
          Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`);
          return;
        }
        if (!isAuthenticated) return promptLogin();
        setBusy(true);
        try {
          setPhone(await reveal());
        } catch (error) {
          toast.error(apiErrorMessage(error, "Could not show the number"));
        } finally {
          setBusy(false);
        }
      }}
      style={[styles.button, styles.outline, { borderColor: colors.primary }]}
    >
      <Text style={[styles.buttonText, { color: colors.primary }]}>
        {phone ? `Call ${phone}` : busy ? "Loading…" : "Show phone number"}
      </Text>
    </Pressable>
  );
}

/**
 * Family / organiser numbers on Events & Notices: hidden until an explicit
 * tap (signed-in only; the server limits and logs each reveal).
 */
export function RevealPhonesButton({ reveal }: { reveal: () => Promise<string[]> }) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const [phones, setPhones] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  if (phones) {
    return (
      <View>
        {phones.map((phone) => (
          <Pressable
            key={phone}
            onPress={() => Linking.openURL(`tel:${phone.replace(/[^d+]/g, "")}`)}
            style={[styles.button, styles.outline, { borderColor: colors.primary }]}
          >
            <Text style={[styles.buttonText, { color: colors.primary }]}>Call {phone}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <Pressable
      disabled={busy}
      onPress={async () => {
        if (!isAuthenticated) return promptLogin();
        setBusy(true);
        try {
          setPhones(await reveal());
        } catch (error) {
          toast.error(apiErrorMessage(error, "Could not show the numbers"));
        } finally {
          setBusy(false);
        }
      }}
      style={[styles.button, styles.outline, { borderColor: colors.primary }]}
    >
      <Text style={[styles.buttonText, { color: colors.primary }]}>
        {busy ? "Loading…" : "Show phone numbers"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginBottom: 10,
  },
  icon: { marginRight: 8 },
  outline: { borderWidth: 2, backgroundColor: "transparent" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

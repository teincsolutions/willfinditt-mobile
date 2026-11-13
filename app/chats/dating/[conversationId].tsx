import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { toast } from "sonner-native";
import { Header } from "@/components/ui/Header";
import {
  useDatingConversations,
  useDatingMessages,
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

export default function DatingChatScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { conversationId } = useLocalSearchParams<{
    conversationId: string;
  }>();
  const queryClient = useQueryClient();
  const myKey = useMyKey();
  const conversationsQuery = useDatingConversations(true);
  const messagesQuery = useDatingMessages(conversationId ?? null, true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const markedRead = useRef(false);

  const conversation = conversationsQuery.data?.find(
    (item) => item.id === conversationId
  );
  const peer = conversation?.peerProfile;
  const messages = [
    ...(messagesQuery.data?.pages.flatMap((page) => page.items) ?? []),
  ].reverse();

  useEffect(() => {
    if (!conversationId || markedRead.current) return;
    markedRead.current = true;
    void datingService
      .markRead(conversationId)
      .then(() =>
        queryClient.invalidateQueries({
          queryKey: [...myKey, "dating-conversations"],
        })
      )
      .catch(() => undefined);
  }, [conversationId, myKey, queryClient]);

  const send = async () => {
    if (!conversationId || !draft.trim()) return;
    setSending(true);
    try {
      await datingService.sendMessage(conversationId, {
        type: "TEXT",
        text: draft.trim(),
      });
      setDraft("");
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-messages", conversationId],
      });
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-conversations"],
      });
    } catch (error) {
      Alert.alert("Could not send message", apiErrorMessage(error, "Please try again."));
    } finally {
      setSending(false);
    }
  };

  const sharePhone = async () => {
    if (!conversationId) return;
    try {
      await datingService.sharePhone(conversationId);
      await queryClient.invalidateQueries({
        queryKey: [...myKey, "dating-messages", conversationId],
      });
      toast.success("Phone number shared");
    } catch (error) {
      Alert.alert(
        "Could not share phone number",
        apiErrorMessage(error, "Add a phone number to your account first.")
      );
    }
  };

  const removeConversation = () => {
    if (!conversationId) return;
    Alert.alert(
      "Delete conversation?",
      "This removes the conversation from your messages.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await datingService.deleteConversation(conversationId);
              await queryClient.invalidateQueries({
                queryKey: [...myKey, "dating-conversations"],
              });
              router.back();
            } catch (error) {
              Alert.alert(
                "Could not delete conversation",
                apiErrorMessage(error, "Please try again.")
              );
            }
          },
        },
      ]
    );
  };

  const reportMessage = (messageId: string) => {
    if (!conversationId) return;
    Alert.alert(
      "Report message?",
      "This message will be sent to our safety team for review.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Report",
          style: "destructive",
          onPress: async () => {
            try {
              await datingService.reportMessage(
                conversationId,
                messageId,
                "Reported from dating messages"
              );
              await queryClient.invalidateQueries({
                queryKey: [...myKey, "dating-messages", conversationId],
              });
              toast.success("Message reported");
            } catch (error) {
              Alert.alert(
                "Could not report message",
                apiErrorMessage(error, "Please try again.")
              );
            }
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title={peer?.nickname ?? "Dating member"}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Conversation actions"
            hitSlop={8}
            onPress={() =>
              Alert.alert("Conversation", "Choose an action", [
                { text: "Share phone number", onPress: () => void sharePhone() },
                {
                  text: "Delete conversation",
                  style: "destructive",
                  onPress: removeConversation,
                },
                { text: "Cancel", style: "cancel" },
              ])
            }
          >
            <MaterialCommunityIcons
              name="dots-horizontal"
              size={23}
              color={colors.text}
            />
          </Pressable>
        }
      />

      <View style={styles.peerBar}>
        <View style={[styles.peerAvatar, { backgroundColor: colors.primaryLight }]}>
          {peer?.photoUrl ? (
            <Image
              source={{ uri: peer.photoUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : (
            <Text style={[styles.peerInitials, { color: colors.primary }]}>
              {initials(peer?.nickname ?? "D")}
            </Text>
          )}
        </View>
        <Text style={[styles.peerName, { color: colors.text }]}>
          {peer?.nickname ?? "Dating member"}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: false })
        }
        showsVerticalScrollIndicator={false}
      >
        {messagesQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
        ) : messages.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textGray }]}>
            Say hello to start the conversation.
          </Text>
        ) : (
          messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.bubble,
                {
                  alignSelf: message.isMine ? "flex-end" : "flex-start",
                  backgroundColor: message.isMine ? colors.primary : colors.background,
                  borderColor: message.isMine ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  { color: message.isMine ? "#fff" : colors.text },
                ]}
              >
                {message.type === "PHONE_SHARE"
                  ? `Phone number: ${message.text}`
                  : message.text}
              </Text>
              {!message.isMine ? (
                <Pressable
                  onPress={() => reportMessage(message.id)}
                  hitSlop={6}
                  style={{ alignSelf: "flex-start", marginTop: 4 }}
                >
                  <Text style={[styles.reportText, { color: colors.error }]}>
                    Report
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.backgroundPrimary,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 10,
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message…"
          placeholderTextColor={colors.placeholder}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
        />
        <Pressable
          disabled={sending || !draft.trim()}
          onPress={() => void send()}
          style={[
            styles.send,
            {
              backgroundColor: colors.primary,
              opacity: sending || !draft.trim() ? 0.5 : 1,
            },
          ]}
        >
          {sending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <MaterialCommunityIcons name="send" size={19} color="#fff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  peerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  peerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  peerInitials: { fontSize: 15, fontWeight: "800" },
  peerName: { fontSize: 15, fontWeight: "800" },
  messages: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 8,
  },
  bubble: {
    maxWidth: "84%",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bubbleText: { fontSize: 14, lineHeight: 19 },
  reportText: { fontSize: 10.5, fontWeight: "700" },
  emptyText: { textAlign: "center", marginTop: 30, fontSize: 13 },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 23,
    paddingHorizontal: 15,
    fontSize: 14,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
});

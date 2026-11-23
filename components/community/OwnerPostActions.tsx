import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { toast } from "sonner-native";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { lostFoundService, noticesService } from "@/services/communityService";

type Kind = "notice" | "lost";

const config = {
  notice: {
    getMine: noticesService.getMine,
    remove: noticesService.remove,
    editPath: "/community/post-notice" as const,
    // Taken-down notices cannot be edited, only deleted.
    canEdit: (status?: string) => status !== "SUSPENDED" && status !== "REJECTED",
  },
  lost: {
    getMine: lostFoundService.getMine,
    remove: lostFoundService.remove,
    editPath: "/community/post-lost-found" as const,
    canEdit: (status?: string) => status === "ACTIVE",
  },
};

/**
 * Edit and Delete on the post itself, shown only to the person who posted
 * it. Ownership is checked with the owner-only endpoint (a 404 for anyone
 * else), so nothing changes for other viewers.
 */
export function OwnerPostActions({
  kind,
  id,
  readOnly = false,
}: {
  kind: Kind;
  id: string;
  /** READ_ONLY sections reject edits and deletes, so show no controls. */
  readOnly?: boolean;
}) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const c = config[kind];

  const mine = useQuery({
    queryKey: ["community", "owner-check", kind, id],
    queryFn: async (): Promise<{ status?: string }> => c.getMine(id),
    enabled: isAuthenticated && Boolean(id),
    retry: false,
    staleTime: 60_000,
  });

  if (readOnly || !isAuthenticated || !mine.data) return null;

  const confirmDelete = () =>
    Alert.alert(
      "Delete this post?",
      "The post and its photos will be deleted. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await c.remove(id);
              await queryClient.invalidateQueries({ queryKey: ["community"] });
              toast.success("Post deleted");
              if (router.canGoBack()) router.back();
              else router.replace("/community");
            } catch {
              toast.error("Could not delete the post. Please try again.");
              setDeleting(false);
            }
          },
        },
      ],
    );

  return (
    <View style={[styles.bar, { backgroundColor: colors.primaryLight }]}>
      <MaterialCommunityIcons name="account-check-outline" size={18} color={colors.primary} />
      <Text style={[styles.label, { color: colors.text }]}>Your post</Text>
      {c.canEdit(mine.data.status) ? (
        <Pressable
          onPress={() => router.push({ pathname: c.editPath, params: { edit: id } })}
          style={[styles.button, { borderColor: colors.primary }]}
          hitSlop={6}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.primary} />
          <Text style={[styles.buttonText, { color: colors.primary }]}>Edit</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        style={[styles.button, { borderColor: colors.error }]}
        hitSlop={6}
        accessibilityRole="button"
      >
        {deleting ? (
          <ActivityIndicator size="small" color={colors.error} />
        ) : (
          <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.error} />
        )}
        <Text style={[styles.buttonText, { color: colors.error }]}>Delete</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  label: { flex: 1, fontSize: 13, fontWeight: "700" },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  buttonText: { fontSize: 13, fontWeight: "700" },
});

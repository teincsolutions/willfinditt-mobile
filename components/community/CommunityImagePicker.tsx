import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { toast } from "sonner-native";
import { useTheme } from "@/hooks/useTheme";
import {
  apiErrorMessage,
  communityService,
} from "@/services/communityService";

export interface UploadedImage {
  assetId: string;
  url: string | null;
}

/**
 * Photo picker for community posts. Each photo is uploaded on its own to
 * the private community store (location data removed) and the form keeps
 * the asset ids. One upload per photo, so any limit the form sets works.
 */
export function CommunityImagePicker({
  images,
  onChange,
  max,
}: {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  max: number;
}) {
  const { colors } = useTheme();
  const [uploading, setUploading] = useState(0);
  const full = images.length >= max;

  const pick = async () => {
    const room = max - images.length;
    if (room <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: room > 1,
      selectionLimit: room,
      quality: 0.8,
    });
    if (result.canceled) return;
    let current = images;
    for (const asset of result.assets.slice(0, room)) {
      setUploading((n) => n + 1);
      try {
        const uploaded = await communityService.uploadImage(asset);
        current = [...current, uploaded];
        onChange(current);
      } catch (error) {
        toast.error(apiErrorMessage(error, "Could not upload a photo"));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  return (
    <View style={styles.wrap}>
      {images.map((img, i) => (
        <View
          key={img.assetId}
          style={[styles.thumb, { backgroundColor: colors.inputBg }]}
        >
          {img.url ? (
            <Image source={{ uri: img.url }} style={styles.image} />
          ) : (
            <Text style={{ color: colors.textGray, fontSize: 12 }}>Photo</Text>
          )}
          <Pressable
            onPress={() => onChange(images.filter((_, j) => j !== i))}
            style={styles.remove}
            accessibilityLabel="Remove photo"
            hitSlop={8}
          >
            <Text style={styles.removeText}>×</Text>
          </Pressable>
        </View>
      ))}
      {!full && (
        <Pressable
          onPress={pick}
          disabled={uploading > 0}
          style={[styles.thumb, styles.add, { borderColor: colors.border }]}
        >
          {uploading > 0 ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={{ color: colors.primary, fontWeight: "700" }}>
              + Photo
            </Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  thumb: {
    width: 84,
    height: 84,
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  add: { borderWidth: 2, borderStyle: "dashed" },
  remove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: { color: "#fff", fontSize: 16, lineHeight: 18 },
});

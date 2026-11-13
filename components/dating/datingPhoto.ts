import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";
import { communityService, datingService } from "@/services/communityService";

export type DatingPhotoSource = "camera" | "library";

/** Ask whether to use the camera or the photo library. */
export function choosePhotoSource(
  title = "Add a photo"
): Promise<DatingPhotoSource | null> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      "Choose where the photo should come from.",
      [
        { text: "Take photo", onPress: () => resolve("camera") },
        { text: "Choose from library", onPress: () => resolve("library") },
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}

export async function pickDatingPhoto({
  source,
  frontCamera = false,
}: {
  source: DatingPhotoSource;
  frontCamera?: boolean;
}): Promise<ImagePicker.ImagePickerAsset | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Camera permission needed",
        "Allow camera access to take your verification photo."
      );
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.82,
      cameraType: frontCamera
        ? ImagePicker.CameraType.front
        : ImagePicker.CameraType.back,
    });
    return result.canceled ? null : result.assets[0] ?? null;
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      "Photo access needed",
      "Allow photo library access to choose a verification photo."
    );
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.82,
  });
  return result.canceled ? null : result.assets[0] ?? null;
}

export async function uploadKycPhoto(asset: ImagePicker.ImagePickerAsset) {
  return datingService.uploadKycImage({
    uri: asset.uri,
    mimeType: asset.mimeType,
    fileName: asset.fileName,
  });
}

export async function uploadDatingProfilePhoto(
  asset: ImagePicker.ImagePickerAsset
) {
  return communityService.uploadImage({
    uri: asset.uri,
    mimeType: asset.mimeType,
    fileName: asset.fileName,
  });
}

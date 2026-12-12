import { Image } from "expo-image";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { FullScreenImageCarousel } from "@/components/ads/FullScreenImageCarousel";
import { useTheme } from "@/hooks/useTheme";

export interface PostPhoto {
  url: string;
  /** Small caption shown under the photo, e.g. "In loving memory". */
  label?: string;
  /** Main photos (the deceased, the poster) go at the top of the post. */
  main?: boolean;
}

const TOP_PHOTOS = 2;
const MORE_COLUMNS = 3;
const GAP = 10;

/**
 * One or two photos for the top of a post; the rest go below the text.
 * Without a main photo, the first two uploaded take the top.
 */
export function splitPhotos(photos: PostPhoto[]) {
  const main = photos.filter((p) => p.main).slice(0, TOP_PHOTOS);
  const top = main.length > 0 ? main : photos.slice(0, TOP_PHOTOS);
  return { top, more: photos.filter((p) => !top.includes(p)) };
}

/**
 * A row (top) or grid (more) of photos. Tapping one opens the full-screen
 * viewer on it, where every photo of the post can be swiped through. Sizes
 * come from the layout in pixels, so each photo always has a real size.
 */
export function PostPhotos({
  photos,
  part,
}: {
  photos: PostPhoto[];
  part: "top" | "more";
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [openAt, setOpenAt] = useState<number | null>(null);

  const { top, more } = splitPhotos(photos);
  const shown = part === "top" ? top : more;
  if (shown.length === 0) return null;

  // Same order as on the page, so swiping continues from the tapped photo.
  const all = [...top, ...more];
  const offset = part === "top" ? 0 : top.length;

  const columns = part === "top" ? top.length : MORE_COLUMNS;
  const tile = Math.floor((width - GAP * (columns - 1)) / columns);
  const height =
    part === "more" ? tile : columns === 1 ? tile / 1.12 : tile * 1.25;

  return (
    <View
      style={styles.wrap}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {part === "more" ? (
        <Text style={[styles.heading, { color: colors.text }]}>More photos</Text>
      ) : null}
      {width > 0 ? (
        <View style={styles.grid}>
          {shown.map((photo, i) => (
            <View key={`${i}-${photo.url}`} style={{ width: tile }}>
              <Pressable
                onPress={() => setOpenAt(offset + i)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Open photo ${offset + i + 1} of ${all.length}${
                  photo.label ? `, ${photo.label}` : ""
                }`}
              >
                <Image
                  source={{ uri: photo.url }}
                  style={{
                    width: tile,
                    height,
                    borderRadius: part === "top" ? 18 : 12,
                    backgroundColor: colors.backgroundGray,
                  }}
                  contentFit="cover"
                  transition={150}
                />
              </Pressable>
              {photo.label ? (
                <Text style={[styles.caption, { color: colors.textGray }]} numberOfLines={1}>
                  {photo.label}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {/* Mounted only while open, so it always starts on the tapped photo. */}
      {openAt !== null ? (
        <FullScreenImageCarousel
          visible
          images={all.map((p) => p.url)}
          initialIndex={openAt}
          onClose={() => setOpenAt(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 18 },
  heading: { fontSize: 16, fontWeight: "700", marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  caption: { fontSize: 12, marginTop: 6 },
});

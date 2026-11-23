import { Image } from "expo-image";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { FullScreenImageCarousel } from "@/components/ads/FullScreenImageCarousel";
import { useTheme } from "@/hooks/useTheme";

export interface CarouselPhoto {
  url: string;
  /** Small caption shown under the photo, e.g. "Funeral poster". */
  label?: string;
}

/**
 * All of a post's photos, one per page: swipe to move, tap to open full
 * screen. The page width comes from the layout in pixels (not percentages),
 * so each photo always has a real size.
 */
export function PhotoCarousel({
  photos,
  aspectRatio = 1,
}: {
  photos: CarouselPhoto[];
  aspectRatio?: number;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [openAt, setOpenAt] = useState<number | null>(null);

  if (photos.length === 0) return null;
  const height = width / aspectRatio;
  const current = photos[Math.min(index, photos.length - 1)];

  return (
    <View
      style={styles.wrap}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 ? (
        <View style={[styles.frame, { height, backgroundColor: colors.backgroundGray }]}>
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p, i) => `${i}-${p.url}`}
            onMomentumScrollEnd={(e) =>
              setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item, index: i }) => (
              <Pressable
                onPress={() => setOpenAt(i)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Open photo ${i + 1} of ${photos.length}`}
              >
                <Image
                  source={{ uri: item.url }}
                  style={{ width, height }}
                  contentFit="cover"
                  transition={150}
                />
              </Pressable>
            )}
          />
          {photos.length > 1 ? (
            <View style={styles.counter} pointerEvents="none">
              <Text style={styles.counterText}>
                {index + 1} / {photos.length}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ aspectRatio, backgroundColor: colors.backgroundGray, borderRadius: 18 }} />
      )}

      <View style={styles.below}>
        <Text style={[styles.caption, { color: colors.textGray }]} numberOfLines={1}>
          {current.label ?? (photos.length > 1 ? "Swipe to see more photos" : "Tap to enlarge")}
        </Text>
        {photos.length > 1 ? (
          <View style={styles.dots}>
            {photos.map((p, i) => (
              <View
                key={`${i}-${p.url}`}
                style={[
                  styles.dot,
                  { backgroundColor: i === index ? colors.primary : colors.border },
                  i === index && styles.dotActive,
                ]}
              />
            ))}
          </View>
        ) : null}
      </View>

      {/* Mounted only while open, so it always starts on the tapped photo. */}
      {openAt !== null ? (
        <FullScreenImageCarousel
          visible
          images={photos.map((p) => p.url)}
          initialIndex={openAt}
          onClose={() => setOpenAt(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  frame: { borderRadius: 18, overflow: "hidden" },
  counter: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  counterText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  below: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 10,
  },
  caption: { flex: 1, fontSize: 12 },
  dots: { flexDirection: "row", gap: 5, alignItems: "center" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 16 },
});

import { ProgressiveImage } from "@/components/ui/ProgressiveImage";
import { AdImageMeta } from "@/types";
import React, { useRef, useState } from "react";
import { FlatList, TouchableOpacity, useWindowDimensions } from "react-native";
import { DotPagination } from "../sliders/DotPagination";
import AppView from "../ui/AppView";
import { FullScreenImageCarousel } from "./FullScreenImageCarousel";

const blurhash = "LKO2?U%2Tw=w]~RBVZRi};RPxuwH";

export function ImageCarousel({
  images,
  imageMeta,
  showPagination = true,
  renderHeader,
  renderFooter,
}: {
  images?: string[];
  /** Per-image metadata, aligned with `images` by index. */
  imageMeta?: AdImageMeta[];
  showPagination?: boolean;
  renderHeader?: React.ReactNode;
  renderFooter?: React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [fullScreenVisible, setFullScreenVisible] = useState(false);
  const [fullScreenIndex, setFullScreenIndex] = useState(0);
  const ref = useRef<FlatList>(null);
  // Reactive width so rotation/orientation changes re-layout the pages
  // instead of overflowing with a stale window width.
  const { width } = useWindowDimensions();

  const handleImagePress = (itemIndex: number) => {
    setFullScreenIndex(itemIndex);
    setFullScreenVisible(true);
  };

  return (
    <AppView style={{ flex: 1 }}>
      <FlatList
        ref={ref}
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, i) => String(i)}
        onScroll={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item, index: itemIndex }) => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleImagePress(itemIndex)}
          >
            <ProgressiveImage
              uri={item}
              thumbnailUri={imageMeta?.[itemIndex]?.thumbnailUrl ?? undefined}
              style={{ width, height: 400 }}
              contentFit="cover"
              placeholder={{ blurhash }}
            />
          </TouchableOpacity>
        )}
      />
      {showPagination && (
        <DotPagination index={index} total={images?.length || 0} />
      )}
      {renderHeader && (
        <AppView style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
          {renderHeader}
        </AppView>
      )}

      {renderFooter && (
        <AppView style={{ position: "absolute", bottom: 0, left: 0, right: 0 }}>
          {renderFooter}
        </AppView>
      )}

      {/* Fullscreen Image Carousel Modal */}
      <FullScreenImageCarousel
        visible={fullScreenVisible}
        images={images || []}
        initialIndex={fullScreenIndex}
        onClose={() => setFullScreenVisible(false)}
      />
    </AppView>
  );
}

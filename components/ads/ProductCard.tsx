import AppText from "@/components/ui/AppText";
import { ProgressiveImage } from "@/components/ui/ProgressiveImage";
import { useTheme } from "@/contexts/ThemeContext";
import { useSaveAd, useUnsaveAd } from "@/hooks/useAds";
import { formatCurrency } from "@/lib/formatCurrency";
import { getImageMeta, imageHeightForWidth } from "@/lib/imageMeta";
import { Ad } from "@/types";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import AppView from "../ui/AppView";
import { FavouriteButton } from "../ui/FavouriteButton";
import { SelectButton } from "../ui/SelectButton";

const { width: DEVICE_WIDTH } = Dimensions.get("window");

const blurhash = "LKO2?U%2Tw=w]~RBVZRi};RPxuwH";

/** Fallback height when the API has no dimensions for the image. */
const DEFAULT_IMAGE_HEIGHT = 150;

export default function ProductCard({
  ad,
  style,
  selectMode,
  isSelected,
  showFavoriteButton = true,
  onSelectToggle,
  onPress,
  onLongPress,
}: {
  ad: Ad;
  style?: StyleProp<ViewStyle>;
  selectMode?: boolean;
  isSelected?: boolean;
  showFavoriteButton?: boolean;
  onSelectToggle?: (selected: boolean) => void;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const { spacing, radius, colors } = useTheme();
  const width = (DEVICE_WIDTH - spacing.md * 2 - spacing.xs) / 2;

  const image = ad.images?.[0] || "";
  const [isSaved, setSaved] = useState(ad.isSaved === true);

  const saveAdMutation = useSaveAd();
  const unsaveAdMutation = useUnsaveAd();

  // The API ships the original pixel size with every image, so the card can
  // reserve the right height up front instead of downloading the full image
  // just to measure it.
  const meta = getImageMeta(ad);
  const imageHeight = imageHeightForWidth(meta, width) ?? DEFAULT_IMAGE_HEIGHT;

  // Sync isSaved state with ad prop
  useEffect(() => {
    setSaved(ad.isSaved === true);
  }, [ad.isSaved]);

  const handleToggleSave = async (newState: boolean) => {
    setSaved(newState);
    try {
      if (newState) {
        await saveAdMutation.mutateAsync(ad.id);
      } else {
        await unsaveAdMutation.mutateAsync(ad.id);
      }
    } catch (error) {
      // Revert on error
      setSaved(!newState);
      console.error("Error toggling save:", error);
    }
  };
  return (
    <Pressable
      onLongPress={onLongPress}
      style={[
        styles.card,
        {
          borderRadius: radius.lg,
          width: width,
          marginBottom: spacing.sm,
          backgroundColor: colors.background,
          borderColor: colors.border,
          overflow: "hidden",
        },
        style,
      ]}
      onPress={selectMode ? () => onSelectToggle?.(!isSelected) : onPress}
    >
      {/* IMAGE */}
      <ProgressiveImage
        uri={image}
        thumbnailUri={meta?.thumbnailUrl ?? undefined}
        contentFit="cover"
        style={[
          styles.image,
          {
            height: imageHeight,
            width: "100%",
            backgroundColor: undefined,
          },
        ]}
        placeholder={{ blurhash }}
      />
      {selectMode && (
        <SelectButton
          active={isSelected || false}
          onToggle={(selected) => onSelectToggle?.(selected)}
        />
      )}
      {ad.isPromoted && (
        <AppView
          style={{
            position: "absolute",
            top: spacing.sm,
            left: spacing.sm,
            backgroundColor: colors.primary,
            borderRadius: 12,
            paddingHorizontal: spacing.sm,
            paddingVertical: 2,
          }}
        >
          <AppText
            variant="xs"
            style={{ color: colors.textWhite, fontWeight: "700" }}
          >
            Sponsored
          </AppText>
        </AppView>
      )}

      {/* CONTENT */}
      <View style={{ padding: spacing.md, gap: spacing.xs }}>
        <AppText variant="md" numberOfLines={2}>
          {ad.title}
        </AppText>
        {ad.address ? (
          <AppText variant="sm" style={{ color: colors.textGray }}>
            {ad.address}
          </AppText>
        ) : (
          <AppText variant="sm" style={{ color: colors.textGray }}>
            {ad.city?.name || "Unknown location"}
          </AppText>
        )}

        <AppView style={[styles.row]}>
          <AppView>
            {/* Supplier indication if needed */}
            {ad.price === 0 && (
              <AppText
                variant="sm"
                style={{ marginTop: 4, color: colors.primary }}
              >
                Contact for price
              </AppText>
            )}

            {ad.price ? (
              <AppText variant="md" style={{ marginTop: 4, fontWeight: "700" }}>
                {formatCurrency(ad.price, "en-GH", ad.currency)}
              </AppText>
            ) : null}
          </AppView>
          {/* SAVE HEART */}
          {showFavoriteButton && (
            <FavouriteButton active={isSaved} onToggle={handleToggleSave} />
          )}
        </AppView>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    position: "relative",
  },
  image: {},
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heart: {},
});

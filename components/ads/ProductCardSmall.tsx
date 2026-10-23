import AppText from "@/components/ui/AppText";
import { ProgressiveImage } from "@/components/ui/ProgressiveImage";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency } from "@/lib/formatCurrency";
import { getImageMeta } from "@/lib/imageMeta";
import { Ad } from "@/types";
import React from "react";
import { Pressable } from "react-native";

interface ProductCardSmallProps {
  ad: Ad;
  onPress?: () => void;
}

const blurhash = "LKO2?U%2Tw=w]~RBVZRi};RPxuwH";

export function ProductCardSmall({ ad, onPress }: ProductCardSmallProps) {
  const { radius, card } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        { width: 120 },
        {
          padding: card.padding,
          gap: card.gap,
          borderRadius: card.radius,
        },
      ]}
    >
      <ProgressiveImage
        uri={ad.images?.[0]}
        thumbnailUri={getImageMeta(ad)?.thumbnailUrl ?? undefined}
        style={{ width: 120, height: 90, borderRadius: radius.md }}
        contentFit="cover"
        placeholder={{ blurhash }}
      />
      {ad.price > 0 && (
        <AppText variant="sm" style={{ marginTop: 4 }}>
          {formatCurrency(ad.price, "en-GH", ad.currency)}
        </AppText>
      )}
      {ad.price === 0 && (
        <AppText variant="sm" style={{ marginTop: 4 }}>
          Contact for price
        </AppText>
      )}
    </Pressable>
  );
}

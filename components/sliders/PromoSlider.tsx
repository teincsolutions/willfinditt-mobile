import AppText from "@/components/ui/AppText";
import { useTheme } from "@/contexts/ThemeContext";
import type { HomeBanner } from "@/types";
import { ImageBackground } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Linking,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { DotPagination } from "./DotPagination";

const { width: DEVICE_WIDTH } = Dimensions.get("window");
const blurhash = "LKO2?U%2Tw=w]~RBVZRi};RPxuwH";

type Slide = HomeBanner & { source?: any };

function openCta(url?: string | null) {
  if (!url) return;
  if (/^https?:\/\//i.test(url)) {
    void Linking.openURL(url);
    return;
  }
  router.push(url as any);
}

export function PromoSlider({ data }: { data: Slide[] }) {
  const { spacing, radius, colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);

  const width = DEVICE_WIDTH - spacing.md * 2;
  const stride = width + spacing.md;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (data.length <= 1) return;
    const timer = setInterval(() => {
      const next = (index + 1) % data.length;
      scrollRef.current?.scrollTo({ x: next * stride, animated: true });
      setIndex(next);
    }, 5000);

    return () => clearInterval(timer);
  }, [index, data.length, stride]);

  return (
    data.length > 0 && (
      <View style={{ marginTop: spacing.lg, marginBottom: -100, zIndex: 100 }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={stride}
          decelerationRate="fast"
          onScroll={(e) => {
            const newIndex = Math.max(
              0,
              Math.min(
                data.length - 1,
                Math.round(e.nativeEvent.contentOffset.x / stride)
              )
            );
            setIndex(newIndex);
          }}
          scrollEventThrottle={16}
          contentContainerStyle={{
            gap: spacing.md,
            paddingHorizontal: spacing.md,
          }}
        >
          {data.map((item) => {
            const textColor = item.textColor || "#ffffff";
            const imageSource = item.imageUrl
              ? { uri: item.imageUrl }
              : item.source;

            const content = (
              <>
                {imageSource && item.imageOverlay && (
                  <View
                    style={{
                      ...StyleSheetAbsoluteFill,
                      backgroundColor: "rgba(0,0,0,0.35)",
                    }}
                  />
                )}
                <View style={{ zIndex: 1, width: "100%" }}>
                  <AppText
                    variant="lg"
                    style={{
                      color: textColor,
                      fontWeight: "bold",
                      textAlign: "center",
                      fontSize: 22,
                    }}
                  >
                    {item.title}
                  </AppText>
                  {!!item.subtitle && (
                    <AppText
                      variant="sm"
                      style={{
                        color: textColor,
                        textAlign: "center",
                        marginTop: 6,
                        opacity: 0.95,
                      }}
                    >
                      {item.subtitle}
                    </AppText>
                  )}

                  {(item.primaryCtaLabel && item.primaryCtaUrl) ||
                  (item.secondaryCtaLabel && item.secondaryCtaUrl) ? (
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: spacing.sm,
                        marginTop: spacing.md,
                        flexWrap: "wrap",
                      }}
                    >
                      {item.primaryCtaLabel && item.primaryCtaUrl && (
                        <Pressable
                          onPress={() => openCta(item.primaryCtaUrl)}
                          style={{
                            backgroundColor: textColor,
                            paddingHorizontal: spacing.lg,
                            paddingVertical: spacing.sm,
                            borderRadius: 999,
                          }}
                        >
                          <AppText
                            variant="sm"
                            style={{
                              color: item.backgroundColor || colors.primary,
                              fontWeight: "bold",
                            }}
                          >
                            {item.primaryCtaLabel}
                          </AppText>
                        </Pressable>
                      )}
                      {item.secondaryCtaLabel && item.secondaryCtaUrl && (
                        <Pressable
                          onPress={() => openCta(item.secondaryCtaUrl)}
                          style={{
                            borderWidth: 1,
                            borderColor: textColor,
                            paddingHorizontal: spacing.lg,
                            paddingVertical: spacing.sm,
                            borderRadius: 999,
                          }}
                        >
                          <AppText
                            variant="sm"
                            style={{ color: textColor, fontWeight: "bold" }}
                          >
                            {item.secondaryCtaLabel}
                          </AppText>
                        </Pressable>
                      )}
                    </View>
                  ) : null}
                </View>
              </>
            );

            if (imageSource) {
              return (
                <ImageBackground
                  key={item.id}
                  source={imageSource}
                  style={{
                    width,
                    height: 210,
                    justifyContent: "center",
                    paddingHorizontal: spacing.lg,
                    alignItems: "center",
                  }}
                  imageStyle={{ borderRadius: radius.lg }}
                  placeholder={{ blurhash }}
                  contentFit="cover"
                >
                  {content}
                </ImageBackground>
              );
            }

            return (
              <View
                key={item.id}
                style={{
                  width,
                  height: 210,
                  justifyContent: "center",
                  paddingHorizontal: spacing.lg,
                  alignItems: "center",
                  borderRadius: radius.lg,
                  backgroundColor: item.backgroundColor || colors.primary,
                }}
              >
                {content}
              </View>
            );
          })}
        </ScrollView>

        <DotPagination index={index} total={data.length} />
      </View>
    )
  );
}

const StyleSheetAbsoluteFill = {
  position: "absolute" as const,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  borderRadius: 16,
};

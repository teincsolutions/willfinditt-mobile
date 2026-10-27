import SellerRating from "@/components/account/SellerRating";
import AdDetailsSkeleton from "@/components/ads/AdDetailsSkeleton";
import { AdInfoBlock } from "@/components/ads/AdInfoBlock";
import { AdSellerProfile } from "@/components/ads/AdSellerProfile";
import DescriptionHTML from "@/components/ads/DescriptionHTML";
import { ImageCarousel } from "@/components/ads/ImageCarousel";
import MoreFromSellerCarousel from "@/components/ads/MoreFromSellerCarousel";
import ProductAttributesSection from "@/components/ads/ProductAttributesSection";
import { ReportSheet } from "@/components/bottom-sheet/ReportSheet";
import { WriteReviewSheet } from "@/components/bottom-sheet/WriteReviewSheet";
import AppView from "@/components/ui/AppView";
import BottomActionBar from "@/components/ui/ButtomActionBar";
import { Header } from "@/components/ui/Header";
import IconButton from "@/components/ui/IconButton";
import { TextButton } from "@/components/ui/TextButton";
import { useAd, useAdActions, useInfiniteAds } from "@/hooks/useAds";
import { useAuth } from "@/hooks/useAuth";
import { useReportAd } from "@/hooks/useModeration";
import { useTheme } from "@/hooks/useTheme";
import { resolveEffectiveFormConfig } from "@/lib/categoryFormConfig";
import { CategoryFieldType } from "@/types";
import { Entypo, Feather, MaterialIcons } from "@expo/vector-icons";
import BottomSheet from "@gorhom/bottom-sheet";
import { router, useLocalSearchParams } from "expo-router";
import { Eye } from "iconsax-react-nativejs";
import { formatPostedDate } from "@/lib/formatDate";
import React, { useEffect, useMemo, useRef } from "react";
import { Alert, Animated, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { logAppViewContent } from "@/services/marketingAnalytics";

export default function AdDetailsScreen() {
  const { adId } = useLocalSearchParams() as { adId: string };
  const { spacing, colors, icons } = useTheme();
  const inserts = useSafeAreaInsets();

  const { data: ad, isLoading } = useAd(adId, !!adId);
  const { user: currentUser, isAuthenticated } = useAuth();

  const formConfig = useMemo(
    () => resolveEffectiveFormConfig(ad?.category),
    [ad?.category]
  );

  const isSellerHidden = Boolean(
    ad?.hideSellerInfo || formConfig.hideSellerInfo
  );

  const carouselImages = useMemo(() => {
    if (ad?.images && ad.images.length > 0) return ad.images;
    return (ad?.fieldValues || [])
      .filter(
        (fv) => fv.categoryField?.type === CategoryFieldType.IMAGE && fv.value
      )
      .map((fv) => fv.value);
  }, [ad?.images, ad?.fieldValues]);

  // Attribution: ad viewed (fires once per ad).
  const trackedViewRef = useRef<string | null>(null);
  useEffect(() => {
    if (ad?.id && trackedViewRef.current !== ad.id) {
      trackedViewRef.current = ad.id;
      logAppViewContent({ contentId: ad.id, contentType: "product" });
    }
  }, [ad?.id]);

  const { data: ads } = useInfiniteAds({
    limit: 10,
    userId: isSellerHidden ? undefined : ad?.userId,
  });
  const relatedAds = isSellerHidden
    ? []
    : ads?.pages.flatMap((page) => page.data) || [];
  const reviewSheetRef = useRef<BottomSheet>(null);
  const reportSheetRef = useRef<BottomSheet>(null);
  const { mutateAsync: reportAd, isPending: isReporting } = useReportAd();

  const {
    handleProfilePress,
    handleMessage,
    handleCall,
    handleShare,
    handleShareAd,
  } = useAdActions(ad, ad?.user?.sellerProfile);

  // Check if current user is the owner of this ad
  const isOwner = currentUser?.id === ad?.userId;

  const lastScrollY = useRef(0);
  const headerOpacity = useRef(new Animated.Value(1)).current;

  // Handle scroll events for header animation
  const handleScroll = (event: any) => {
    const currentScrollY = event.nativeEvent.contentOffset.y;
    const diff = currentScrollY - lastScrollY.current;

    if (Math.abs(diff) > 1) {
      if (diff > 0 && currentScrollY > 50) {
        Animated.timing(headerOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start();
      } else if (diff < 0) {
        Animated.timing(headerOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }).start();
      }
      lastScrollY.current = currentScrollY;
    }
  };

  const handleReviewPress = () => {
    if (!isAuthenticated) {
      Alert.alert("Login", "You need to be logged in to write a review.", [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Login",
          onPress: () => {
            router.push({
              pathname: "/(auth)/login",
              params: { redirectTo: `/ads/[adId]`, adId: adId },
            });
          },
        },
      ]);
      return;
    }

    if (ad?.user) {
      reviewSheetRef.current?.expand();
    }
  };

  const handleReportPress = () => {
    if (!isAuthenticated) {
      Alert.alert("Login", "You need to be logged in to report an ad.", [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Login",
          onPress: () => {
            router.push({
              pathname: "/(auth)/login",
              params: { redirectTo: `/ads/[adId]`, adId: adId },
            });
          },
        },
      ]);
      return;
    }

    reportSheetRef.current?.expand();
  };

  const strippedDescription = (ad?.description || "")
    .replace(/<[^>]*>/g, "")
    .trim();
  const showDescription =
    Boolean(strippedDescription) && !formConfig.hideDescription;

  const renderMainSection = () => {
    return (
      <>
        <AppView
          style={{
            gap: spacing.lg,
            paddingBottom: spacing.lg,
            backgroundColor: colors.background,
            marginBottom: spacing.md,
          }}
        >
          <ImageCarousel
            renderFooter={
              <AppView
                style={{
                  flexDirection: "row",
                  justifyContent: "flex-end",
                  alignItems: "center",
                  padding: spacing.md,
                }}
              >
                {formatPostedDate(ad?.createdAt) ? (
                  <TextButton title={formatPostedDate(ad?.createdAt)} />
                ) : null}
              </AppView>
            }
            images={carouselImages}
            imageMeta={ad?.imageMeta}
            showPagination={false}
          />
          <AdInfoBlock ad={ad} />

          {!isSellerHidden && (
            <SellerRating
              style={{ marginHorizontal: spacing.md }}
              rating={ad?.user?.sellerProfile?.rating || 0}
              totalReviews={ad?.user?.sellerProfile?.totalReviews || 0}
              onReviewPress={handleReviewPress}
            />
          )}

          <ProductAttributesSection ad={ad} />
          {showDescription && (
            <DescriptionHTML html={ad?.description || ""} />
          )}
        </AppView>
        {/* Seller Profile Section */}
        <AppView
          style={{
            backgroundColor: colors.background,
          }}
        >
          <AdSellerProfile
            handleProfilePress={isSellerHidden ? undefined : handleProfilePress}
            handleCall={handleCall}
            handleMessage={handleMessage}
            handleShare={handleShare}
            ad={ad}
          />
          {!isSellerHidden && <MoreFromSellerCarousel ads={relatedAds} />}
        </AppView>
      </>
    );
  };

  return (
    <AppView
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
    >
      {/* Fixed Header */}
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          opacity: headerOpacity,
        }}
      >
        <Header
          left={
            <IconButton
              onPress={() => router.back()}
              icon={
                <Entypo
                  color={colors.iconBlack}
                  name="chevron-with-circle-left"
                  size={icons.md}
                />
              }
            />
          }
          right={
            <AppView
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              {isOwner && (
                <IconButton
                  onPress={() => router.push(`/ads/${adId}/edit`)}
                  icon={
                    <Feather
                      name="edit"
                      color={colors.iconBlack}
                      size={icons.sm}
                    />
                  }
                  style={{ backgroundColor: colors.backgroundGray }}
                />
              )}
              <IconButton
                onPress={handleShareAd}
                icon={
                  <Feather
                    name="share"
                    size={icons.sm}
                    color={colors.iconBlack}
                  />
                }
              />
              {!isOwner && (
                <IconButton
                  onPress={handleReportPress}
                  icon={
                    <MaterialIcons
                      name="report"
                      size={icons.md}
                      color={colors.error}
                    />
                  }
                  style={{ backgroundColor: colors.backgroundGray }}
                />
              )}
              <TextButton
                backgroundColor={colors.backgroundGray}
                isLeft
                icon={<Eye size={icons.sm} color={colors.iconBlack} />}
                titleStyle={{ color: colors.text }}
                title={String(ad?.views || 0)}
              />
            </AppView>
          }
          containerStyle={{
            backgroundColor: "transparent",
            paddingHorizontal: spacing.md,
          }}
        />
      </Animated.View>

      <ScrollView
        style={{ backgroundColor: colors.backgroundGray }}
        contentContainerStyle={{ paddingBottom: spacing.md, gap: spacing.sm }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {isLoading ? <AdDetailsSkeleton /> : renderMainSection()}
      </ScrollView>
      <BottomActionBar
        style={{ paddingBottom: inserts.bottom + spacing.sm }}
        onMessage={handleMessage}
        onCall={handleCall}
      />

      {ad?.user && !isSellerHidden && (
        <WriteReviewSheet
          ref={reviewSheetRef}
          seller={ad.user}
          close={() => {
            reviewSheetRef.current?.close();
          }}
        />
      )}

      {adId && (
        <ReportSheet
          ref={reportSheetRef}
          title="Report Ad"
          onReport={async (values) => {
            await reportAd({ adId, data: values });
          }}
          isReporting={isReporting}
          close={() => {
            reportSheetRef.current?.close();
          }}
        />
      )}
    </AppView>
  );
}

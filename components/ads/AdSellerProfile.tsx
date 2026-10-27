import AppText from "@/components/ui/AppText";
import { useTheme } from "@/contexts/ThemeContext";
import { resolveEffectiveFormConfig } from "@/lib/categoryFormConfig";
import { Ad } from "@/types";
import { Feather } from "@expo/vector-icons";
import { format } from "date-fns";
import { Call, Message } from "iconsax-react-nativejs";
import React, { useMemo } from "react";
import { Pressable } from "react-native";
import AppView from "../ui/AppView";
import { Avatar } from "../ui/Avatar";
import { ProductCardSmallLandscapeSkeleton } from "./ProductCardSmallLandscapeSkeleton";

export function AdSellerProfile({
  ad,
  handleProfilePress,
  handleCall,
  handleMessage,
  handleShare,
}: {
  ad?: Ad;
  handleProfilePress?: () => void;
  handleCall?: () => void;
  handleMessage?: () => void;
  handleShare?: () => void;
}) {
  const { spacing, colors, icons } = useTheme();
  const formConfig = useMemo(
    () => resolveEffectiveFormConfig(ad?.category),
    [ad?.category]
  );

  const isSellerHidden = Boolean(
    ad?.hideSellerInfo || formConfig.hideSellerInfo
  );

  if (ad?.user == null && !isSellerHidden) {
    return <ProductCardSmallLandscapeSkeleton />;
  }

  if (isSellerHidden) {
    const nicknameDisplay =
      ad?.nickname || ad?.user?.firstName || "Anonymous";
    return (
      <AppView
        style={{
          padding: spacing.md,
          flexDirection: "row",
          gap: spacing.sm,
          alignItems: "center",
          minWidth: 0,
        }}
      >
        <Avatar
          verified={false}
          size="lg"
          uri={undefined}
          styleContainer={{ flexShrink: 0 }}
        />
        <AppView style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: spacing.xs }}>
          <AppText
            variant="lg"
            numberOfLines={1}
            ellipsizeMode="tail"
            style={{ fontWeight: "700", color: colors.primary }}
          >
            {nicknameDisplay}
          </AppText>
          <AppText variant="xs" style={{ color: colors.textLightGray }}>
            Personal details hidden • Chat in-app safely
          </AppText>
        </AppView>
        <AppView
          style={{ flexDirection: "row", gap: spacing.sm, flexShrink: 0 }}
        >
          {Boolean(ad?.contactPhone || ad?.contactPhone2) && (
            <Call
              onPress={handleCall}
              size={icons.lg}
              color={colors.iconBlack}
            />
          )}
          <Message
            onPress={handleMessage}
            size={icons.lg}
            color={colors.iconBlack}
          />
          <Feather
            onPress={handleShare}
            name="share-2"
            size={icons.lg}
            color={colors.iconBlack}
          />
        </AppView>
      </AppView>
    );
  }

  // "Member since" uses the seller profile's join date, falling back to the
  // account creation date when the profile has no timestamp.
  const joinedAt = ad?.user?.sellerProfile?.createdAt || ad?.user?.createdAt;

  return (
    <AppView
      style={{
        padding: spacing.md,
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "center",
        minWidth: 0,
      }}
    >
      <Avatar
        verified={ad?.user?.isVerified}
        size="lg"
        uri={ad?.user?.avatar}
        onPress={handleProfilePress}
        styleContainer={{ flexShrink: 0 }}
      />
      {/* Text column yields between avatar and action icons on narrow screens */}
      <Pressable
        onPress={handleProfilePress}
        style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: spacing.xs }}
      >
        {/* Public seller identity: business name, else the account
            holder's name. Never username, phone or email. */}
        <AppText
          variant="lg"
          numberOfLines={2}
          ellipsizeMode="tail"
          style={{ fontWeight: "700", color: colors.primary }}
        >
          {ad?.user?.sellerProfile?.businessName ||
            `${ad?.user?.firstName || ""} ${ad?.user?.lastName || ""}`.trim() ||
            "Private seller"}
        </AppText>
        <AppText variant="xs" style={{ color: colors.textLightGray }}>
          {joinedAt ? `Member since ${format(joinedAt, "MMMM yyyy")}` : null}
        </AppText>
      </Pressable>
      <AppView
        style={{ flexDirection: "row", gap: spacing.sm, flexShrink: 0 }}
      >
        <Call onPress={handleCall} size={icons.lg} color={colors.iconBlack} />
        <Message
          onPress={handleMessage}
          size={icons.lg}
          color={colors.iconBlack}
        />
        <Feather
          onPress={handleShare}
          name="share-2"
          size={icons.lg}
          color={colors.iconBlack}
        />
      </AppView>
    </AppView>
  );
}

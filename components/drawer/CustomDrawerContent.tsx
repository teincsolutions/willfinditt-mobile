import { useTheme } from "@/contexts/ThemeContext";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import {
    DrawerContentComponentProps,
    DrawerContentScrollView,
} from "@react-navigation/drawer";
import React from "react";

import { useAuth } from "@/hooks/useAuth";
import { useChatStats } from "@/hooks/useChats";
import { isOpen, useSections } from "@/hooks/useCommunity";
import { useNotificationCount } from "@/hooks/useOneNightNotifications";
import { useMySeller } from "@/hooks/useSeller";
import { mmkvStorage } from "@/utils/mmkvStorage";
import { router } from "expo-router";
import { Alert } from "react-native";
import DrawerMenuItem from "./DrawerMenuItem";
import DrawerPromoCard from "./DrawerPromoCard";
import DrawerUserHeader from "./DrawerUserHeader";

export default function CustomDrawerContent(
  props: DrawerContentComponentProps,
) {
  const { colors, icons, spacing } = useTheme();
  const { logoutAsync, isAuthenticated, user } = useAuth();
  const { sellerProfile } = useMySeller();
  const { data: chatStats } = useChatStats(isAuthenticated);
  // Get device token for notification count (works for both authenticated and anonymous users)
  const deviceToken = mmkvStorage.getItem("fcm_token");
  const { unreadCount: notificationCount } = useNotificationCount(
    user?.id,
    deviceToken,
  );
  // Community sections: links appear only while a section is open, and
  // "Sell" asks for the post type only while one is open for posting.
  const { data: sections } = useSections();
  const sectionState = (key: string) =>
    sections?.find((s) => s.key === key)?.state;
  const noticesOpen = isOpen(sectionState("event_notices"));
  const lostFoundOpen = isOpen(sectionState("lost_found"));
  const anyPostingOpen =
    sectionState("event_notices") === "ON" ||
    sectionState("lost_found") === "ON";

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await logoutAsync();
          router.push("/(auth)/login");
        },
      },
    ]);
  };

  const handleLogin = () => {
    Alert.alert("Login", "Do you want to login now?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "OK",
        onPress: () => {
          router.push("/(auth)/login");
        },
      },
    ]);
  };

  return (
    <DrawerContentScrollView
      style={{
        backgroundColor: colors.background,
        padding: spacing.md,
      }}
    >
      {/* USER HEADER */}
      <DrawerUserHeader
        onPress={() => {
          if (!isAuthenticated) {
            handleLogin();
            return;
          }
          router.push("/account/profile");
        }}
      />
      {/* MENU ITEMS */}
      <DrawerMenuItem
        label="Home"
        active={props.state.index === 0}
        onPress={() => {
          props.navigation.navigate("index");
        }}
        icon={({ active }) => (
          <MaterialCommunityIcons
            name={active ? "home" : "home-outline"}
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />

      <DrawerMenuItem
        label="Sell"
        onPress={() => {
          if (!isAuthenticated) {
            handleLogin();
            return;
          }
          router.push(anyPostingOpen ? "/community/post" : "/ads/create");
        }}
        icon={({ active }) => (
          <MaterialCommunityIcons
            name="plus-box-outline"
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />

      {noticesOpen && (
        <DrawerMenuItem
          label="Events & Notices"
          onPress={() => router.push("/community/notices")}
          icon={() => (
            <MaterialCommunityIcons
              name="calendar-heart"
              size={icons.md}
              color={colors.iconGray}
            />
          )}
        />
      )}

      {lostFoundOpen && (
        <DrawerMenuItem
          label="Lost & Found"
          onPress={() => router.push("/community/lost-found")}
          icon={() => (
            <MaterialCommunityIcons
              name="map-search-outline"
              size={icons.md}
              color={colors.iconGray}
            />
          )}
        />
      )}

      {(noticesOpen || lostFoundOpen) && isAuthenticated && (
        <DrawerMenuItem
          label="My community posts"
          onPress={() => router.push("/community/mine")}
          icon={() => (
            <MaterialCommunityIcons
              name="account-group-outline"
              size={icons.md}
              color={colors.iconGray}
            />
          )}
        />
      )}

      <DrawerMenuItem
        label="Favorites"
        active={props.state.index === 1}
        onPress={() => {
          if (!isAuthenticated) {
            handleLogin();
            return;
          }
          props.navigation.navigate("favorites");
        }}
        icon={({ active }) => (
          <MaterialCommunityIcons
            name="heart-outline"
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />

      <DrawerMenuItem
        label="Messages"
        active={props.state.index === 2}
        count={chatStats?.unreadMessages}
        onPress={() => {
          if (!isAuthenticated) {
            handleLogin();
            return;
          }
          props.navigation.navigate("messages");
        }}
        icon={({ active }) => (
          <Feather
            name="message-square"
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />

      <DrawerMenuItem
        label="Notifications"
        active={props.state.index === 3}
        count={notificationCount}
        onPress={() => {
          props.navigation.navigate("notifications");
        }}
        icon={({ active }) => (
          <Ionicons
            name={active ? "notifications" : "notifications-outline"}
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />
      {sellerProfile && (
        <DrawerMenuItem
          label="Business"
          onPress={() => {
            if (!isAuthenticated) {
              handleLogin();
              return;
            }
            router.push("/account/business");
          }}
          icon={({ active }) => (
            <Ionicons
              name={active ? "business" : "business-outline"}
              size={icons.md}
              color={active ? colors.iconWhite : colors.iconGray}
            />
          )}
        />
      )}
      <DrawerMenuItem
        label="Settings & Security"
        active={props.state.index === 4}
        onPress={() => {
          if (!isAuthenticated) {
            handleLogin();
            return;
          }
          props.navigation.navigate("settings");
        }}
        icon={({ active }) => (
          <Feather
            name="shield"
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />
      <DrawerMenuItem
        label="Support & About Us"
        active={props.state.index === 5}
        onPress={() => {
          props.navigation.navigate("support");
        }}
        icon={({ active }) => (
          <Feather
            name="headphones"
            size={icons.md}
            color={active ? colors.iconWhite : colors.iconGray}
          />
        )}
      />
      {/* PROMO CARD */}
      {!sellerProfile ? (
        <DrawerPromoCard
          onPress={() => {
            if (!isAuthenticated) {
              handleLogin();
              return;
            }
            router.push({ pathname: "/account/business" });
          }}
        />
      ) : null}
      {/* LOGOUT */}

      {isAuthenticated ? (
        <DrawerMenuItem
          label="Logout"
          onPress={handleLogout}
          labelStyle={{ color: colors.accentRed }}
          icon={() => (
            <Feather name="log-out" size={icons.md} color={colors.accentRed} />
          )}
          style={{ marginTop: spacing.lg }}
        />
      ) : (
        <DrawerMenuItem
          label="Login Or Signup"
          onPress={handleLogin}
          labelStyle={{ color: colors.success }}
          icon={() => (
            <Feather name="log-in" size={icons.md} color={colors.success} />
          )}
          style={{ marginTop: spacing.lg }}
        />
      )}
    </DrawerContentScrollView>
  );
}

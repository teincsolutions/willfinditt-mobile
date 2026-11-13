import CustomDrawerContent from "@/components/drawer/CustomDrawerContent";
import DrawerHeaderToggle from "@/components/drawer/DrawerHeaderToggle";
import { BackButton } from "@/components/ui/BackButton";
import { Header } from "@/components/ui/Header";
import { useTheme } from "@/contexts/ThemeContext";
import { DrawerHeaderProps } from "@react-navigation/drawer";
import { Drawer } from "expo-router/drawer";
import React from "react";

export default function TabLayout() {
  const { spacing } = useTheme();
  return (
    <Drawer
      screenOptions={{
        drawerStyle: { width: "70%" },
        header: ({ route, options }: DrawerHeaderProps) => (
          <Header
            left={
              // "My community" is a pushed sub-screen, not a drawer
              // destination; give it a back button instead of the menu.
              route.name === "community-profile" ? (
                <BackButton />
              ) : (
                <DrawerHeaderToggle />
              )
            }
            title={options.title}
            containerStyle={{ paddingVertical: spacing.sm }}
          />
        ),
      }}
      drawerContent={CustomDrawerContent}
    >
      <Drawer.Screen name="index" options={{ headerShown: false, title:"Home" }} />
      <Drawer.Screen name="favorites" />
      <Drawer.Screen name="messages" />
      <Drawer.Screen name="notifications" />
      <Drawer.Screen name="settings" options={{ headerShown: false }} />
      <Drawer.Screen name="support" />
      <Drawer.Screen name="community" options={{ headerShown: false, title: "Community" }} />
      <Drawer.Screen name="dating" options={{ headerShown: false, title: "Dating" }} />
      <Drawer.Screen
        name="community-profile"
        options={{ title: "My community" }}
      />
    </Drawer>
  );
}

import queryClient, { persistOptions } from "@/lib/query-client";
import { focusManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import React, { useEffect } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";

interface QueryProviderProps {
  children: React.ReactNode;
}

/**
 * React Query only knows about browser window focus. On a phone,
 * `refetchOnWindowFocus` does nothing until it is told when the app comes
 * back to the foreground, so stale screens are refreshed on return.
 */
function onAppStateChange(status: AppStateStatus) {
  if (Platform.OS !== "web") {
    focusManager.setFocused(status === "active");
  }
}

/**
 * Query Provider with MMKV Persistence
 *
 * Wraps the app with TanStack Query's PersistQueryClientProvider
 * to enable persistent caching using MMKV storage
 */
export function QueryProvider({ children }: QueryProviderProps) {
  useEffect(() => {
    const subscription = AppState.addEventListener("change", onAppStateChange);
    return () => subscription.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

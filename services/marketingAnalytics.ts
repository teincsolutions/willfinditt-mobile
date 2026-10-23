import Constants from "expo-constants";

/**
 * Facebook App Events for ad-campaign attribution (mobile).
 *
 * Reads the Facebook App ID from runtime config (EXPO_PUBLIC_FB_APP_ID) so
 * no ID is hardcoded. All functions are safe no-ops until init() succeeds —
 * the app must contain the native FB SDK for events to flow. The SDK is not
 * bundled in current builds: it crashed iOS at launch without a Facebook
 * client token.
 */

let initialized = false;

type EventsLogger = {
  logEvent: (eventName: string, ...args: Array<number | Record<string, string | number>>) => void;
  logPurchase: (amount: number, currency: string, params?: Record<string, string | number>) => void;
};

let AppEventsLogger: { new (): EventsLogger } | null = null;
let Settings: {
  setAppID: (id: string) => void;
  initializeSDK: () => void;
  setAutoLogAppEventsEnabled: (enabled: boolean) => void;
  setAdvertiserIDCollectionEnabled: (enabled: boolean) => void;
} | null = null;

function loadSdk(): boolean {
  if (AppEventsLogger && Settings) return true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sdk = require("react-native-fbsdk-next");
    AppEventsLogger = sdk.AppEventsLogger ?? null;
    Settings = sdk.Settings ?? null;
    return !!(AppEventsLogger && Settings);
  } catch {
    return false;
  }
}

export function initMarketingAnalytics(): void {
  try {
    const appId =
      process.env.EXPO_PUBLIC_FB_APP_ID ||
      (Constants.expoConfig?.extra as any)?.fbAppId;
    if (!appId || !loadSdk()) return;
    Settings!.setAppID(String(appId));
    Settings!.setAutoLogAppEventsEnabled(true);
    Settings!.setAdvertiserIDCollectionEnabled(true);
    Settings!.initializeSDK();
    initialized = true;
  } catch {
    initialized = false;
  }
}

function logger(): EventsLogger | null {
  if (!initialized) return null;
  try {
    return new AppEventsLogger!();
  } catch {
    return null;
  }
}

function safeLog(fn: (l: EventsLogger) => void): void {
  try {
    const l = logger();
    if (l) fn(l);
  } catch {
    // Analytics must never break the user flow.
  }
}

export function logAppViewContent(params?: {
  contentId?: string;
  contentType?: string;
}): void {
  safeLog((l) =>
    l.logEvent("fb_mobile_content_view", {
      ...(params?.contentId ? { fb_content_id: params.contentId } : {}),
      ...(params?.contentType ? { fb_content_type: params.contentType } : {}),
    }),
  );
}

export function logAppSearch(searchString?: string): void {
  safeLog((l) =>
    l.logEvent("fb_mobile_search", {
      ...(searchString ? { fb_search_string: searchString } : {}),
    }),
  );
}

/** Seller contact reveal / chat start — lead signal for campaigns. */
export function logAppContact(contentId?: string): void {
  safeLog((l) =>
    l.logEvent("Contact", {
      ...(contentId ? { fb_content_id: contentId } : {}),
    }),
  );
}

export function logAppRegistration(method?: string): void {
  safeLog((l) =>
    l.logEvent("fb_mobile_complete_registration", {
      ...(method ? { fb_registration_method: method } : {}),
    }),
  );
}

export function logAppPurchase(amount: number, currency = "GHS"): void {
  safeLog((l) => l.logPurchase(amount, currency));
}

/** Ad published from the app. */
export function logAppPostAd(contentId?: string): void {
  safeLog((l) =>
    l.logEvent("PostAd", {
      ...(contentId ? { fb_content_id: contentId } : {}),
    }),
  );
}

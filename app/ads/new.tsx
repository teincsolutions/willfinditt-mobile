import { Redirect } from "expo-router";
import React from "react";

/**
 * Website uses /ads/new for the create-ad page. The app route is /ads/create,
 * so map the incoming universal link instead of treating "new" as an ad id.
 */
export default function NewAdDeepLinkScreen() {
  return <Redirect href="/ads/create" />;
}

import { Image, type ImageProps } from "expo-image";
import React, { useState } from "react";
import { resizedImageUrl, type ResizedWidth } from "@/lib/resizedImage";

type Props = Omit<ImageProps, "source"> & {
  uri?: string | null;
  /** Pixels to download; about 3x the size on screen. */
  targetWidth: ResizedWidth;
};

/**
 * A CMS picture (category icon, home banner) at the size it is shown.
 * The originals run to 3 MB. If the small copy cannot be loaded, the
 * original is used, as before.
 */
export function ResizedImage({ uri, targetWidth, onError, ...props }: Props) {
  // Kept with its picture, so a reused card tries the small copy again.
  const [failed, setFailed] = useState<string | null>(null);
  const small = uri ? resizedImageUrl(uri, targetWidth) : null;
  const useSmall = small !== null && small !== uri && failed !== uri;

  return (
    <Image
      cachePolicy="memory-disk"
      {...props}
      source={{ uri: (useSmall ? small : uri) ?? "" }}
      onError={(event) => {
        if (useSmall && uri) setFailed(uri);
        else onError?.(event);
      }}
    />
  );
}

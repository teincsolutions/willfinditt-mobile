import { useQuery } from "@tanstack/react-query";
import { homeBannerService } from "@/services/homeBannerService";
import type { HomeBanner } from "@/types";

export const HOME_BANNER_QUERY_KEY = ["home-banners"] as const;

export const useHomeBanners = () => {
  return useQuery<HomeBanner[]>({
    queryKey: HOME_BANNER_QUERY_KEY,
    queryFn: homeBannerService.getActive,
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};

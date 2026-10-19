import api from "./api";
import type { HomeBanner } from "@/types";

export const homeBannerService = {
  getActive: async (): Promise<HomeBanner[]> => {
    const response = await api.get("/api/v1/home-banners");
    return response.data?.data || [];
  },
};

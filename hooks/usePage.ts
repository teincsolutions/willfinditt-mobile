import { useQuery } from "@tanstack/react-query";
import { pageService, PageData } from "@/services/pageService";

export const usePage = (slug: string) => {
  return useQuery<PageData>({
    queryKey: ["page", slug],
    queryFn: () => pageService.getPageBySlug(slug),
    enabled: !!slug,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
    refetchOnMount: "always", // Always pick up CMS text edits instead of serving 30-day persisted cache
  });
};

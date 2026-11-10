import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  communityService,
  lostFoundService,
  noticesService,
} from "@/services/communityService";
import type {
  EventType,
  LostFoundKind,
  SectionKey,
  SectionState,
} from "@/types/community";

/** Which community sections are available. Entry points read this. */
export const useSections = () =>
  useQuery({
    queryKey: ["community", "sections"],
    queryFn: communityService.sections,
    staleTime: 60_000,
    retry: 1,
  });

export const useSection = (key: SectionKey) => {
  const query = useSections();
  const flag = query.data?.find((f) => f.key === key);
  return {
    isLoading: query.isLoading,
    state: (flag?.state ?? "OFF") as SectionState,
    bannerMessage: flag?.bannerMessage ?? null,
    refetch: query.refetch,
  };
};

/** True when the section is visible to users (ON or READ_ONLY). */
export const isOpen = (state?: SectionState) =>
  state === "ON" || state === "READ_ONLY";

export const useNotices = (filters: { eventType?: EventType; profile?: string }) =>
  useInfiniteQuery({
    queryKey: ["community", "notices", filters],
    queryFn: ({ pageParam }) =>
      noticesService.list({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

export const useNoticeFormConfig = () =>
  useQuery({
    queryKey: ["community", "notices", "form-config"],
    queryFn: noticesService.formConfig,
    staleTime: 5 * 60_000,
  });

export const useLostFoundFormConfig = () =>
  useQuery({
    queryKey: ["community", "lost-found", "form-config"],
    queryFn: lostFoundService.formConfig,
    staleTime: 5 * 60_000,
  });

export const useLostFound = (filters: { kind?: LostFoundKind; category?: string }) =>
  useInfiniteQuery({
    queryKey: ["community", "lost-found", filters],
    queryFn: ({ pageParam }) =>
      lostFoundService.list({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { AUTH_QUERY_KEYS } from "@/hooks/queryKeys";
import {
  communityService,
  datingService,
  lostFoundService,
  noticesService,
} from "@/services/communityService";
import type {
  CommunitySearchSuggestion,
  CursorPage,
  DatingGender,
  DatingLookingFor,
  EventType,
  LostFoundKind,
  SectionKey,
  SectionState,
} from "@/types/community";

/**
 * How long notice and lost & found posts count as fresh. The app's default
 * is 1 hour and the cache survives restarts, so a post an admin suspended or
 * rejected kept showing for up to an hour. Keep this short.
 */
export const COMMUNITY_POST_STALE_MS = 30_000;

/**
 * True when the server says a post no longer exists for this viewer (ended,
 * deleted, suspended or rejected). React Query keeps the old data when a
 * refetch fails, so detail screens must check this instead of `data` alone.
 */
export const isPostGone = (error: unknown) =>
  isAxiosError(error) &&
  (error.response?.status === 404 || error.response?.status === 410);

/** Which community sections are available. Entry points read this. */
export const useSections = () =>
  useQuery({
    queryKey: ["community", "sections"],
    queryFn: communityService.sections,
    staleTime: 60_000,
    // Feature flags gate whole screens (including Dating), so a cached
    // snapshot must be refreshed whenever a gated screen mounts.
    refetchOnMount: "always",
    retry: 2,
  });

/**
 * State of one section. `isError` means the flags could not be loaded,
 * which is not the same as OFF: screens show a retry instead.
 */
export const useSection = (key: SectionKey) => {
  const query = useSections();
  const flag = query.data?.find((f) => f.key === key);
  return {
    isLoading: query.isLoading,
    isError: query.isError && !query.data,
    state: (flag?.state ?? "OFF") as SectionState,
    bannerMessage: flag?.bannerMessage ?? null,
    refetch: query.refetch,
  };
};

/** True when the section is visible to users (ON or READ_ONLY). */
export const isOpen = (state?: SectionState) =>
  state === "ON" || state === "READ_ONLY";

/**
 * Query key prefix for the signed-in user's own community data. Includes
 * the user id, so switching accounts never shows the previous user's posts.
 */
export const useMyKey = () => {
  // Read the signed-in user from the cache (useAuth would add a logout
  // listener per screen).
  const user = useQueryClient().getQueryData<{ id: string } | null>(
    AUTH_QUERY_KEYS.AUTH_USER
  );
  return ["community", "me", user?.id ?? "signed-out"] as const;
};

/** Pages of the signed-in user's own posts. */
export function useMinePages<T>(
  key: readonly unknown[],
  fetchPage: (cursor?: string) => Promise<CursorPage<T>>,
  enabled: boolean
) {
  return useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
    // Owners should see a suspension or rejection promptly too.
    staleTime: COMMUNITY_POST_STALE_MS,
  });
}

export const useNotices = (
  filters: {
    eventType?: EventType;
    profile?: string;
    city?: string;
    q?: string;
  },
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: ["community", "notices", filters],
    queryFn: ({ pageParam }) =>
      noticesService.list({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
    staleTime: COMMUNITY_POST_STALE_MS,
  });

export const useNoticeFormConfig = () =>
  useQuery({
    queryKey: ["community", "notices", "form-config"],
    queryFn: noticesService.formConfig,
    staleTime: 5 * 60_000,
  });

/** Server-backed title suggestions for the notices search header. */
export const useNoticeSuggestions = (q: string | undefined, enabled = true) =>
  useQuery<CommunitySearchSuggestion[]>({
    queryKey: ["community", "notices", "suggestions", q],
    queryFn: () => noticesService.suggestions(q as string),
    enabled: enabled && Boolean(q),
    staleTime: 30_000,
  });

export const useLostFoundFormConfig = () =>
  useQuery({
    queryKey: ["community", "lost-found", "form-config"],
    queryFn: lostFoundService.formConfig,
    staleTime: 5 * 60_000,
  });

export const useLostFound = (
  filters: {
    kind?: LostFoundKind;
    category?: string;
    city?: string;
    q?: string;
  },
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: ["community", "lost-found", filters],
    queryFn: ({ pageParam }) =>
      lostFoundService.list({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
    staleTime: COMMUNITY_POST_STALE_MS,
  });

/** Server-backed title suggestions for the lost & found search header. */
export const useLostFoundSuggestions = (
  q: string | undefined,
  enabled = true,
) =>
  useQuery<CommunitySearchSuggestion[]>({
    queryKey: ["community", "lost-found", "suggestions", q],
    queryFn: () => lostFoundService.suggestions(q as string),
    enabled: enabled && Boolean(q),
    staleTime: 30_000,
  });

// --- Love & Dating (Phase 2 — plan v3 PR 14) --------------------------------

export const useMyDatingKyc = (enabled = true) => {
  const myKey = useMyKey();
  return useQuery({
    queryKey: [...myKey, "dating-kyc"],
    queryFn: datingService.myKyc,
    enabled,
    retry: false,
  });
};

export const useMyDatingProfile = (enabled = true) => {
  const myKey = useMyKey();
  return useQuery({
    queryKey: [...myKey, "dating-profile"],
    queryFn: datingService.myProfile,
    enabled,
    retry: false,
  });
};

export const useDatingPosts = (
  filters: {
    city?: string;
    gender?: DatingGender;
    lookingFor?: DatingLookingFor;
  },
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: ["community", "dating", "posts", filters],
    queryFn: ({ pageParam }) =>
      datingService.listPosts({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });

export const useDatingProfiles = (
  filters: {
    city?: string;
    gender?: DatingGender;
    lookingFor?: DatingLookingFor;
  },
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: ["community", "dating", "profiles", filters],
    queryFn: ({ pageParam }) =>
      datingService.listProfiles({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });

export const useDatingConversations = (enabled = true) => {
  const myKey = useMyKey();
  return useQuery({
    queryKey: [...myKey, "dating-conversations"],
    queryFn: datingService.listConversations,
    enabled,
    refetchInterval: 15_000,
  });
};

export const useDatingMessages = (
  conversationId: string | null,
  enabled = true
) => {
  const myKey = useMyKey();
  return useInfiniteQuery({
    queryKey: [...myKey, "dating-messages", conversationId],
    queryFn: ({ pageParam }) =>
      datingService.listMessages(conversationId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && Boolean(conversationId),
    refetchInterval: 10_000,
  });
};

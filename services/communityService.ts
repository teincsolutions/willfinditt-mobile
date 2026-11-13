import api from "./api";
import type {
  CommunityImage,
  CommunitySearchSuggestion,
  CursorPage,
  DatingConversation,
  DatingFormConfig,
  DatingGender,
  DatingKycState,
  DatingKycSubmitInput,
  DatingLookingFor,
  DatingMessage,
  DatingMyProfile,
  DatingPost,
  DatingPostInput,
  DatingProfileInput,
  DatingPublicProfile,
  EventFormConfig,
  EventPost,
  EventPostInput,
  EventProfile,
  EventProfileInput,
  EventType,
  ListingPeriodInput,
  LostFoundFormConfig,
  LostFoundInput,
  LostFoundKind,
  LostFoundPost,
  SectionFlag,
} from "@/types/community";

const V1 = "/api/v1";

export const communityService = {
  sections: async (): Promise<SectionFlag[]> =>
    (await api.get(`${V1}/feature-flags`)).data.data,

  /**
   * Uploads one photo to the private community store. The server re-encodes
   * it (removing location and camera data); posts refer to it by assetId.
   * One photo per request, so the number of photos is set by the form only.
   */
  uploadImage: async (photo: {
    uri: string;
    mimeType?: string | null;
    fileName?: string | null;
  }): Promise<Required<CommunityImage>> => {
    const form = new FormData();
    form.append("file", {
      uri: photo.uri,
      type: photo.mimeType || "image/jpeg",
      name: photo.fileName || `photo-${Date.now()}.jpg`,
    } as unknown as Blob);
    const res = await api.post(`${V1}/community/media`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const { assetId, url } = res.data.data;
    return { assetId, url };
  },
};

type EditableEvent = Partial<Omit<EventPostInput, keyof ListingPeriodInput>>;
type EditableLostFound = Partial<Omit<LostFoundInput, keyof ListingPeriodInput>>;

export const noticesService = {
  formConfig: async (): Promise<EventFormConfig> =>
    (await api.get(`${V1}/event-notices/form-config`)).data.data,
  list: async (params: {
    eventType?: EventType;
    profile?: string;
    city?: string;
    q?: string;
    cursor?: string;
  }): Promise<CursorPage<EventPost>> =>
    (await api.get(`${V1}/event-notices/posts`, { params })).data,
  suggestions: async (q: string): Promise<CommunitySearchSuggestion[]> =>
    (
      await api.get(`${V1}/event-notices/search/suggestions`, {
        params: { q, limit: 8 },
      })
    ).data.data,
  get: async (id: string): Promise<EventPost> =>
    (await api.get(`${V1}/event-notices/posts/${id}`)).data.data,
  profile: async (id: string): Promise<EventProfile> =>
    (await api.get(`${V1}/event-notices/profiles/${id}`)).data.data,
  /** Explicit tap to see a family's numbers (signed-in, limited, logged). */
  revealProfilePhones: async (id: string): Promise<string[]> =>
    (await api.post(`${V1}/event-notices/profiles/${id}/phones`)).data.data
      .phones,
  myProfile: async (): Promise<EventProfile | null> =>
    (await api.get(`${V1}/event-notices/profile/me`)).data.data,
  saveProfile: async (input: EventProfileInput): Promise<EventProfile> =>
    (await api.post(`${V1}/event-notices/profile/me`, input)).data.data,
  mine: async (cursor?: string): Promise<CursorPage<EventPost>> =>
    (await api.get(`${V1}/event-notices/posts/mine`, { params: { cursor } }))
      .data,
  /** One of my notices, any status, with asset ids (for editing). */
  getMine: async (id: string): Promise<EventPost> =>
    (await api.get(`${V1}/event-notices/posts/mine/${id}`)).data.data,
  create: async (input: EventPostInput): Promise<EventPost> =>
    (await api.post(`${V1}/event-notices/posts`, input)).data.data,
  update: async (id: string, input: EditableEvent): Promise<EventPost> =>
    (await api.patch(`${V1}/event-notices/posts/${id}`, input)).data.data,
  renew: async (id: string, input: ListingPeriodInput): Promise<EventPost> =>
    (await api.post(`${V1}/event-notices/posts/${id}/renew`, input)).data.data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`${V1}/event-notices/posts/${id}`);
  },
  chat: async (id: string): Promise<{ chatId: string }> =>
    (await api.post(`${V1}/event-notices/posts/${id}/chat`)).data.data,
};

export const lostFoundService = {
  formConfig: async (): Promise<LostFoundFormConfig> =>
    (await api.get(`${V1}/lost-found/form-config`)).data.data,
  list: async (params: {
    kind?: LostFoundKind;
    category?: string;
    city?: string;
    q?: string;
    cursor?: string;
  }): Promise<CursorPage<LostFoundPost>> =>
    (await api.get(`${V1}/lost-found/posts`, { params })).data,
  suggestions: async (q: string): Promise<CommunitySearchSuggestion[]> =>
    (
      await api.get(`${V1}/lost-found/search/suggestions`, {
        params: { q, limit: 8 },
      })
    ).data.data,
  get: async (id: string): Promise<LostFoundPost> =>
    (await api.get(`${V1}/lost-found/posts/${id}`)).data.data,
  mine: async (cursor?: string): Promise<CursorPage<LostFoundPost>> =>
    (await api.get(`${V1}/lost-found/posts/mine`, { params: { cursor } })).data,
  /** One of my posts, any status, with asset ids (for editing). */
  getMine: async (id: string): Promise<LostFoundPost> =>
    (await api.get(`${V1}/lost-found/posts/mine/${id}`)).data.data,
  create: async (input: LostFoundInput): Promise<LostFoundPost> =>
    (await api.post(`${V1}/lost-found/posts`, input)).data.data,
  update: async (id: string, input: EditableLostFound): Promise<LostFoundPost> =>
    (await api.patch(`${V1}/lost-found/posts/${id}`, input)).data.data,
  resolve: async (id: string): Promise<LostFoundPost> =>
    (await api.post(`${V1}/lost-found/posts/${id}/resolve`)).data.data,
  renew: async (id: string, input: ListingPeriodInput): Promise<LostFoundPost> =>
    (await api.post(`${V1}/lost-found/posts/${id}/renew`, input)).data.data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`${V1}/lost-found/posts/${id}`);
  },
  revealPhone: async (id: string): Promise<string> =>
    (await api.post(`${V1}/lost-found/posts/${id}/phone`)).data.data.phone,
  chat: async (id: string): Promise<{ chatId: string }> =>
    (await api.post(`${V1}/lost-found/posts/${id}/chat`)).data.data,
};

export const datingService = {
  formConfig: async (): Promise<DatingFormConfig> =>
    (await api.get(`${V1}/dating/form-config`)).data.data,

  myKyc: async (): Promise<DatingKycState | null> =>
    (await api.get(`${V1}/dating/kyc/me`)).data.data,

  uploadKycImage: async (
    photo: {
      uri: string;
      mimeType?: string | null;
      fileName?: string | null;
    },
    options?: {
      /** 0..1 upload progress, when the platform reports a total size. */
      onProgress?: (fraction: number) => void;
      signal?: AbortSignal;
    }
  ): Promise<{ key: string; url: string }> => {
    const form = new FormData();
    form.append("file", {
      uri: photo.uri,
      type: photo.mimeType || "image/jpeg",
      name: photo.fileName || `kyc-${Date.now()}.jpg`,
    } as unknown as Blob);
    const res = await api.post(`${V1}/dating/kyc/upload`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      signal: options?.signal,
      // Never leave the face step stuck on an upload forever.
      timeout: 45_000,
      onUploadProgress: (event) => {
        const fraction = event.total
          ? event.loaded / event.total
          : event.progress;
        if (typeof fraction === "number" && Number.isFinite(fraction)) {
          options?.onProgress?.(Math.max(0, Math.min(1, fraction)));
        }
      },
    });
    return res.data.data;
  },

  submitKyc: async (input: DatingKycSubmitInput): Promise<DatingKycState> =>
    (await api.post(`${V1}/dating/kyc/me`, input)).data.data,

  myProfile: async (): Promise<DatingMyProfile | null> =>
    (await api.get(`${V1}/dating/profile/me`)).data.data,

  createProfile: async (input: DatingProfileInput): Promise<DatingMyProfile> =>
    (await api.post(`${V1}/dating/profile/me`, input)).data.data,

  updateProfile: async (input: DatingProfileInput): Promise<DatingMyProfile> =>
    (await api.patch(`${V1}/dating/profile/me`, input)).data.data,

  deleteProfile: async (): Promise<void> => {
    await api.delete(`${V1}/dating/profile/me`);
  },

  listPosts: async (params: {
    city?: string;
    gender?: DatingGender;
    lookingFor?: DatingLookingFor;
    cursor?: string;
  }): Promise<CursorPage<DatingPost>> =>
    (await api.get(`${V1}/dating/posts`, { params })).data,

  listProfiles: async (params: {
    city?: string;
    gender?: DatingGender;
    lookingFor?: DatingLookingFor;
    cursor?: string;
  }): Promise<CursorPage<DatingPublicProfile>> =>
    (await api.get(`${V1}/dating/profiles`, { params })).data,

  createPost: async (input: DatingPostInput): Promise<DatingPost> =>
    (await api.post(`${V1}/dating/posts`, input)).data.data,

  startConversation: async (postId: string): Promise<DatingConversation> =>
    (await api.post(`${V1}/dating/posts/${postId}/conversations`)).data.data,

  startProfileConversation: async (
    profileId: string
  ): Promise<DatingConversation> =>
    (
      await api.post(`${V1}/dating/profiles/${profileId}/conversations`)
    ).data.data,

  listConversations: async (): Promise<DatingConversation[]> =>
    (await api.get(`${V1}/dating/conversations`)).data.items,

  listMessages: async (
    conversationId: string,
    cursor?: string
  ): Promise<CursorPage<DatingMessage>> =>
    (
      await api.get(`${V1}/dating/conversations/${conversationId}/messages`, {
        params: { cursor },
      })
    ).data,

  sendMessage: async (
    conversationId: string,
    input: {
      type?: "TEXT" | "IMAGE" | "PHONE_SHARE";
      text?: string;
      mediaAssetId?: string;
    }
  ): Promise<DatingMessage> =>
    (
      await api.post(
        `${V1}/dating/conversations/${conversationId}/messages`,
        input
      )
    ).data.data,

  markRead: async (conversationId: string): Promise<void> => {
    await api.post(`${V1}/dating/conversations/${conversationId}/read`);
  },

  sharePhone: async (
    conversationId: string,
    phone?: string
  ): Promise<DatingMessage> =>
    (
      await api.post(`${V1}/dating/conversations/${conversationId}/messages`, {
        type: "PHONE_SHARE",
        ...(phone ? { text: phone } : {}),
      })
    ).data.data,

  deleteConversation: async (conversationId: string): Promise<void> => {
    await api.delete(`${V1}/dating/conversations/${conversationId}`);
  },

  reportMessage: async (
    conversationId: string,
    messageId: string,
    reason: string
  ): Promise<void> => {
    await api.post(`${V1}/dating/conversations/${conversationId}/report`, {
      messageId,
      reason,
    });
  },
};

export function apiErrorMessage(error: unknown, fallback: string): string {
  const m = (error as { response?: { data?: { message?: string | string[] } } })
    ?.response?.data?.message;
  if (Array.isArray(m)) return m.join(", ");
  return m || fallback;
}

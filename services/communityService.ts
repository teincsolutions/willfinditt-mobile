import api from "./api";
import type {
  CursorPage,
  EventFormConfig,
  EventPost,
  EventPostInput,
  EventProfile,
  EventProfileInput,
  EventType,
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
};

export const noticesService = {
  formConfig: async (): Promise<EventFormConfig> =>
    (await api.get(`${V1}/event-notices/form-config`)).data.data,
  list: async (params: {
    eventType?: EventType;
    profile?: string;
    cursor?: string;
  }): Promise<CursorPage<EventPost>> =>
    (await api.get(`${V1}/event-notices/posts`, { params })).data,
  get: async (id: string): Promise<EventPost> =>
    (await api.get(`${V1}/event-notices/posts/${id}`)).data.data,
  profile: async (id: string): Promise<EventProfile> =>
    (await api.get(`${V1}/event-notices/profiles/${id}`)).data.data,
  myProfile: async (): Promise<EventProfile | null> =>
    (await api.get(`${V1}/event-notices/profile/me`)).data.data,
  saveProfile: async (input: EventProfileInput): Promise<EventProfile> =>
    (await api.post(`${V1}/event-notices/profile/me`, input)).data.data,
  mine: async (): Promise<CursorPage<EventPost>> =>
    (await api.get(`${V1}/event-notices/posts/mine`)).data,
  create: async (input: EventPostInput): Promise<EventPost> =>
    (await api.post(`${V1}/event-notices/posts`, input)).data.data,
  update: async (
    id: string,
    input: Partial<EventPostInput>
  ): Promise<EventPost> =>
    (await api.patch(`${V1}/event-notices/posts/${id}`, input)).data.data,
  chat: async (id: string): Promise<{ chatId: string }> =>
    (await api.post(`${V1}/event-notices/posts/${id}/chat`)).data.data,
};

export const lostFoundService = {
  formConfig: async (): Promise<LostFoundFormConfig> =>
    (await api.get(`${V1}/lost-found/form-config`)).data.data,
  list: async (params: {
    kind?: LostFoundKind;
    category?: string;
    cursor?: string;
  }): Promise<CursorPage<LostFoundPost>> =>
    (await api.get(`${V1}/lost-found/posts`, { params })).data,
  get: async (id: string): Promise<LostFoundPost> =>
    (await api.get(`${V1}/lost-found/posts/${id}`)).data.data,
  mine: async (): Promise<CursorPage<LostFoundPost>> =>
    (await api.get(`${V1}/lost-found/posts/mine`)).data,
  create: async (input: LostFoundInput): Promise<LostFoundPost> =>
    (await api.post(`${V1}/lost-found/posts`, input)).data.data,
  update: async (
    id: string,
    input: Partial<LostFoundInput>
  ): Promise<LostFoundPost> =>
    (await api.patch(`${V1}/lost-found/posts/${id}`, input)).data.data,
  resolve: async (id: string): Promise<LostFoundPost> =>
    (await api.post(`${V1}/lost-found/posts/${id}/resolve`)).data.data,
  revealPhone: async (id: string): Promise<string> =>
    (await api.post(`${V1}/lost-found/posts/${id}/phone`)).data.data.phone,
  chat: async (id: string): Promise<{ chatId: string }> =>
    (await api.post(`${V1}/lost-found/posts/${id}/chat`)).data.data,
};

export function apiErrorMessage(error: unknown, fallback: string): string {
  const m = (error as { response?: { data?: { message?: string | string[] } } })
    ?.response?.data?.message;
  if (Array.isArray(m)) return m.join(", ");
  return m || fallback;
}

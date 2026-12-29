import { apiFetch } from "@/lib/auth-fetch";

/** Same limits as the API. */
export const ANNOUNCEMENT_TITLE_MAX = 150;
export const ANNOUNCEMENT_MESSAGE_MAX = 5000;

export type AnnouncementStatus = "draft" | "published";

export type AnnouncementDeliveryStatus =
  | "not_sent"
  | "pending"
  | "sending"
  | "sent"
  | "partial"
  | "failed"
  | "no_recipients";

export type Announcement = {
  id: string;
  title: string;
  message: string;
  status: AnnouncementStatus;
  publishedAt: string | null;
  createdBy: { id: string; name: string } | null;
  publishedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  delivery: {
    status: AnnouncementDeliveryStatus;
    error: string | null;
    recipientCount: number;
    deviceCount: number;
    sentCount: number;
    failedCount: number;
    invalidTokenCount: number;
    retryableCount: number;
  };
};

export type AnnouncementInput = { title: string; message: string };

export type AnnouncementListFilters = {
  page: number;
  pageSize: number;
  search?: string;
  status?: AnnouncementStatus;
};

export type AnnouncementListResult = {
  data: Announcement[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await apiFetch(`/api/announcements${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export function fetchAnnouncements(filters: AnnouncementListFilters) {
  const params = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
  });
  if (filters.search) params.set("search", filters.search);
  if (filters.status) params.set("status", filters.status);
  return request<AnnouncementListResult>(`?${params}`);
}

async function one(path: string, method: string, body?: unknown): Promise<Announcement> {
  return (await request<{ data: Announcement }>(path, method, body)).data;
}

/** Creates a draft, or updates the draft with the given id. */
export function saveAnnouncementDraft(id: string | null, input: AnnouncementInput) {
  return id ? one(`/${id}`, "PUT", input) : one("", "POST", { ...input, status: "draft" });
}

export function publishAnnouncement(id: string) {
  return one(`/${id}/publish`, "POST");
}

export function retryAnnouncementDelivery(id: string) {
  return one(`/${id}/retry-delivery`, "POST");
}

export function deleteAnnouncement(id: string) {
  return request<{ success: boolean }>(`/${id}`, "DELETE");
}

export function isDelivering(a: Announcement): boolean {
  return a.delivery.status === "pending" || a.delivery.status === "sending";
}

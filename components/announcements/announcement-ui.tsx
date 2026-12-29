import { Bell } from "lucide-react";
import type {
  Announcement,
  AnnouncementDeliveryStatus,
  AnnouncementStatus,
} from "@/lib/queries/announcements";

const STATUS: Record<AnnouncementStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-slate-100 text-slate-700 ring-slate-200/80" },
  published: { label: "Published", className: "bg-emerald-50 text-emerald-800 ring-emerald-200/80" },
};

const DELIVERY: Record<AnnouncementDeliveryStatus, { label: string; className: string }> = {
  not_sent: { label: "Not sent", className: "bg-slate-100 text-slate-700 ring-slate-200/80" },
  pending: { label: "Sending…", className: "bg-blue-50 text-blue-800 ring-blue-200/80" },
  sending: { label: "Sending…", className: "bg-blue-50 text-blue-800 ring-blue-200/80" },
  sent: { label: "Sent", className: "bg-emerald-50 text-emerald-800 ring-emerald-200/80" },
  partial: { label: "Partly sent", className: "bg-amber-50 text-amber-800 ring-amber-200/80" },
  failed: { label: "Failed", className: "bg-red-50 text-red-800 ring-red-200/80" },
  no_recipients: { label: "No devices", className: "bg-slate-100 text-slate-700 ring-slate-200/80" },
};

function Pill({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {label}
    </span>
  );
}

export function AnnouncementStatusBadge({ status }: { status: AnnouncementStatus }) {
  return <Pill {...STATUS[status]} />;
}

export function DeliveryBadge({ announcement }: { announcement: Announcement }) {
  if (announcement.status === "draft") return <span className="text-xs text-slate-400">—</span>;
  return <Pill {...DELIVERY[announcement.delivery.status]} />;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Approximates how the push looks on a phone, followed by the full text. */
export function AnnouncementPreview({ title, message }: { title: string; message: string }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-100 p-4">
        <div className="flex gap-3 rounded-xl bg-white p-3 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white">
            <Bell className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
            <p className="line-clamp-2 break-words text-sm text-slate-600">{message}</p>
          </div>
        </div>
      </div>
      <div className="max-h-72 overflow-y-auto">
        <p className="break-words text-base font-semibold text-slate-900">{title}</p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{message}</p>
      </div>
    </div>
  );
}

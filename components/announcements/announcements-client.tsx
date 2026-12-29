"use client";

import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { DataTable, DataTableToolbar, type DataColumn } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { RowActionsMenu, type RowActionItem } from "@/components/ui/row-actions-menu";
import { AnnouncementFormModal } from "@/components/announcements/announcement-form-modal";
import {
  AnnouncementStatusBadge,
  DeliveryBadge,
  formatDateTime,
} from "@/components/announcements/announcement-ui";
import {
  deleteAnnouncement,
  fetchAnnouncements,
  isDelivering,
  retryAnnouncementDelivery,
  type Announcement,
  type AnnouncementStatus,
} from "@/lib/queries/announcements";
import { invalidateAnnouncements } from "@/lib/queries/invalidate";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 10;
const POLL_MS = 2000;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

export function AnnouncementsClient() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | AnnouncementStatus>("");
  /** `null` announcement means "create". */
  const [form, setForm] = useState<{ announcement: Announcement | null } | null>(null);
  const [viewing, setViewing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, search: search || undefined, status: status || undefined }),
    [page, search, status],
  );

  const query = useQuery({
    queryKey: queryKeys.announcements.list(filters),
    queryFn: () => fetchAnnouncements(filters),
    placeholderData: keepPreviousData,
    // Delivery runs in the background on the server, so follow it until it settles.
    refetchInterval: (q) => (q.state.data?.data.some(isDelivering) ? POLL_MS : false),
  });

  const rows = query.data?.data ?? [];
  const totalPages = query.data?.pagination.totalPages ?? 1;
  // Show fresh delivery numbers in the open details dialog.
  const current = viewing ? (rows.find((r) => r.id === viewing.id) ?? viewing) : null;

  // Deleting the last row of the last page leaves the page number out of range.
  useEffect(() => {
    if (query.data && !query.isPlaceholderData && page > totalPages) setPage(totalPages);
  }, [query.data, query.isPlaceholderData, page, totalPages]);

  async function run(action: () => Promise<unknown>, success: string) {
    setNotice(null);
    try {
      await action();
      setNotice({ ok: true, text: success });
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "Request failed" });
    } finally {
      void invalidateAnnouncements(queryClient);
    }
  }

  async function retry(a: Announcement) {
    setRetrying(true);
    await run(() => retryAnnouncementDelivery(a.id), "Sending again to the devices that failed.");
    setRetrying(false);
  }

  function actionsFor(a: Announcement): RowActionItem[] {
    const items: RowActionItem[] = [{ id: "view", label: "View details", onClick: () => setViewing(a) }];
    if (a.status === "draft") {
      items.push(
        { id: "edit", label: "Edit or publish", onClick: () => setForm({ announcement: a }) },
        { id: "delete", label: "Delete draft", danger: true, onClick: () => setDeleting(a) },
      );
    } else if (a.delivery.retryableCount > 0 && !isDelivering(a)) {
      items.push({ id: "retry", label: "Retry failed deliveries", onClick: () => void retry(a) });
    }
    return items;
  }

  const columns: DataColumn<Announcement>[] = [
    {
      id: "title",
      header: "Announcement",
      cell: (a) => (
        <div className="max-w-xs">
          <button
            type="button"
            onClick={() => setViewing(a)}
            className="block max-w-full truncate text-left font-medium text-slate-900 hover:text-primary-700 hover:underline"
          >
            {a.title}
          </button>
          <p className="truncate text-xs text-slate-500">{a.message}</p>
        </div>
      ),
    },
    { id: "status", header: "Status", cell: (a) => <AnnouncementStatusBadge status={a.status} /> },
    { id: "createdBy", header: "Created by", cell: (a) => a.createdBy?.name || "—" },
    {
      id: "createdAt",
      header: "Created",
      className: "whitespace-nowrap",
      cell: (a) => formatDateTime(a.createdAt),
    },
    {
      id: "publishedAt",
      header: "Published",
      className: "whitespace-nowrap",
      cell: (a) => formatDateTime(a.publishedAt),
    },
    {
      id: "recipients",
      header: "Recipients",
      cell: (a) =>
        a.status === "draft" || isDelivering(a) ? (
          <span className="text-xs text-slate-400">—</span>
        ) : (
          a.delivery.recipientCount
        ),
    },
    { id: "delivery", header: "Delivery", cell: (a) => <DeliveryBadge announcement={a} /> },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (a) => <RowActionsMenu items={actionsFor(a)} aria-label={`Actions for ${a.title}`} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">
            Write announcements and send them as push notifications to all portal users.
          </p>
        </div>
        <Button className="shrink-0 gap-2" onClick={() => setForm({ announcement: null })}>
          <Plus className="h-4 w-4" />
          Create announcement
        </Button>
      </div>

      {notice ? (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm font-medium ring-1 ring-inset ${
            notice.ok
              ? "bg-emerald-50 text-emerald-800 ring-emerald-200/80"
              : "bg-red-50 text-red-800 ring-red-200/80"
          }`}
        >
          {notice.text}
        </p>
      ) : null}

      <Card>
        <CardBody className="space-y-4 p-0 sm:p-0">
          <DataTableToolbar className="border-b border-slate-100 px-4 py-3 sm:px-5">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Search announcements"
                  placeholder="Search title or message…"
                  value={searchInput}
                  maxLength={200}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 shadow-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
                />
              </div>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as "" | AnnouncementStatus);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-0 text-sm text-slate-700 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-200"
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </DataTableToolbar>

          <div className="px-2 sm:px-4">
            {query.isError ? (
              <div className="space-y-3 px-4 py-12 text-center">
                <p role="alert" className="text-sm text-red-600">
                  {query.error.message}
                </p>
                <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <DataTable
                columns={columns}
                rows={rows}
                rowId={(a) => a.id}
                selectedIds={new Set()}
                onToggleRow={() => {}}
                onToggleAllPage={() => {}}
                allSelectedOnPage={false}
                loading={query.isPending}
                emptyMessage={
                  search || status ? "No announcements match your filters." : "No announcements yet."
                }
                onRowClick={setViewing}
              />
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 sm:px-6">
            <p className="text-sm text-slate-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      {form ? (
        <AnnouncementFormModal
          key={form.announcement?.id ?? "new"}
          announcement={form.announcement}
          onClose={() => setForm(null)}
          onSaved={(published) => {
            setNotice({
              ok: true,
              text: published ? "Announcement published. Notifications are being sent." : "Draft saved.",
            });
            void invalidateAnnouncements(queryClient);
          }}
        />
      ) : null}

      {current ? (
        <Modal open size="lg" title={current.title} onClose={() => setViewing(null)}>
          <div className="space-y-5">
            <p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words text-sm text-slate-700">
              {current.message}
            </p>
            <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <Detail label="Status">
                <AnnouncementStatusBadge status={current.status} />
              </Detail>
              <Detail label="Created by">{current.createdBy?.name || "—"}</Detail>
              <Detail label="Created">{formatDateTime(current.createdAt)}</Detail>
              {current.status === "published" ? (
                <>
                  <Detail label="Published">{formatDateTime(current.publishedAt)}</Detail>
                  <Detail label="Published by">{current.publishedBy?.name || "—"}</Detail>
                  <Detail label="Delivery">
                    <DeliveryBadge announcement={current} />
                  </Detail>
                  {isDelivering(current) ? null : (
                    <>
                      <Detail label="Recipients">{current.delivery.recipientCount}</Detail>
                      <Detail label="Devices reached">
                        {current.delivery.sentCount} of {current.delivery.deviceCount}
                      </Detail>
                      <Detail label="Failed / expired">
                        {current.delivery.failedCount} / {current.delivery.invalidTokenCount}
                      </Detail>
                    </>
                  )}
                </>
              ) : null}
            </dl>
            {current.delivery.error ? (
              <p className="break-words rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                {current.delivery.error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              {current.status === "draft" ? (
                <Button
                  onClick={() => {
                    setForm({ announcement: current });
                    setViewing(null);
                  }}
                >
                  Edit or publish
                </Button>
              ) : current.delivery.retryableCount > 0 && !isDelivering(current) ? (
                <Button disabled={retrying} onClick={() => void retry(current)}>
                  {retrying ? "Retrying…" : "Retry failed deliveries"}
                </Button>
              ) : null}
            </div>
          </div>
        </Modal>
      ) : null}

      <ConfirmModal
        open={deleting !== null}
        title="Delete draft?"
        message={`"${deleting?.title ?? ""}" will be permanently removed.`}
        confirmLabel="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target) void run(() => deleteAnnouncement(target.id), "Draft deleted.");
        }}
      />
    </div>
  );
}

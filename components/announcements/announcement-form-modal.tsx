"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/Textarea";
import { AnnouncementPreview } from "@/components/announcements/announcement-ui";
import {
  ANNOUNCEMENT_MESSAGE_MAX,
  ANNOUNCEMENT_TITLE_MAX,
  publishAnnouncement,
  saveAnnouncementDraft,
  type Announcement,
} from "@/lib/queries/announcements";

type Errors = { title?: string; message?: string };

function validate(title: string, message: string): Errors {
  const errors: Errors = {};
  if (!title) errors.title = "Title is required";
  else if (title.length > ANNOUNCEMENT_TITLE_MAX)
    errors.title = `Title must be at most ${ANNOUNCEMENT_TITLE_MAX} characters`;
  if (!message) errors.message = "Message is required";
  else if (message.length > ANNOUNCEMENT_MESSAGE_MAX)
    errors.message = `Message must be at most ${ANNOUNCEMENT_MESSAGE_MAX} characters`;
  return errors;
}

/** Create or edit a draft, preview it, then save or publish. Mount it with a `key` per announcement. */
export function AnnouncementFormModal({
  announcement,
  onClose,
  onSaved,
}: {
  announcement: Announcement | null;
  onClose: () => void;
  /** Called after every successful save; `published` is true when it also went out. */
  onSaved: (published: boolean) => void;
}) {
  // Kept after the first save so a failed publish can be repeated without creating a second draft.
  const [draftId, setDraftId] = useState(announcement?.id ?? null);
  const [title, setTitle] = useState(announcement?.title ?? "");
  const [message, setMessage] = useState(announcement?.message ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState("");

  const input = { title: title.trim(), message: message.trim() };

  function isValid() {
    const next = validate(input.title, input.message);
    setErrors(next);
    return !next.title && !next.message;
  }

  async function submit(action: "draft" | "publish") {
    if (busy || !isValid()) return;
    setBusy(action);
    setError("");
    let saved = false;
    try {
      const draft = await saveAnnouncementDraft(draftId, input);
      saved = true;
      setDraftId(draft.id);
      if (action === "publish") await publishAnnouncement(draft.id);
      onSaved(action === "publish");
      onClose();
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Request failed";
      setError(saved ? `Saved as a draft, but publishing failed: ${reason}` : reason);
      if (saved) onSaved(false);
      setBusy(null);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={previewing ? "Preview announcement" : draftId ? "Edit draft" : "Create announcement"}
      description={
        previewing ? "This is what users will receive." : "Drafts are private until you publish them."
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="space-y-5">
        {previewing ? (
          <AnnouncementPreview {...input} />
        ) : (
          <>
            <div>
              <Input
                label="Announcement title"
                name="announcement-title"
                value={title}
                maxLength={ANNOUNCEMENT_TITLE_MAX}
                required
                error={errors.title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }}
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {title.length}/{ANNOUNCEMENT_TITLE_MAX}
              </p>
            </div>
            <div>
              <Textarea
                label="Announcement message"
                name="announcement-message"
                rows={7}
                value={message}
                maxLength={ANNOUNCEMENT_MESSAGE_MAX}
                required
                error={errors.message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setErrors((prev) => ({ ...prev, message: undefined }));
                }}
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {message.length}/{ANNOUNCEMENT_MESSAGE_MAX}
              </p>
            </div>
          </>
        )}

        <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <span className="font-medium text-slate-800">Audience:</span> All portal users
        </p>

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          {previewing ? (
            <Button variant="ghost" disabled={busy !== null} onClick={() => setPreviewing(false)}>
              Back to edit
            </Button>
          ) : (
            <Button variant="ghost" disabled={busy !== null} onClick={onClose}>
              Cancel
            </Button>
          )}
          <Button variant="secondary" disabled={busy !== null} onClick={() => void submit("draft")}>
            {busy === "draft" ? "Saving…" : "Save as draft"}
          </Button>
          {previewing ? (
            <Button disabled={busy !== null} onClick={() => void submit("publish")}>
              {busy === "publish" ? "Publishing…" : "Publish now"}
            </Button>
          ) : (
            <Button
              disabled={busy !== null}
              onClick={() => {
                if (isValid()) setPreviewing(true);
              }}
            >
              Preview &amp; publish
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

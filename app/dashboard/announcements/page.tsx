"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session-context";
import { canManageAnnouncements } from "@/lib/permissions";
import { AnnouncementsClient } from "@/components/announcements/announcements-client";

export default function AnnouncementsPage() {
  const { user } = useSession();
  const router = useRouter();
  const allowed = canManageAnnouncements(user.role);

  useEffect(() => {
    if (!allowed) router.replace("/dashboard");
  }, [allowed, router]);

  if (!allowed) return null;
  return <AnnouncementsClient />;
}

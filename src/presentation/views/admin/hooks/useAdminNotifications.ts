"use client";

import { useMemo, useState } from "react";
import { notifyCaptain } from "@/src/infrastructure/services/NotificationService";

interface NotificationEntry {
  id: string;
  captainUid: string;
  message: string;
  createdAt: string;
}

export function useAdminNotifications() {
  const [history, setHistory] = useState<NotificationEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function notify(captainUid: string, message: string) {
    try {
      setError(null);
      await notifyCaptain(captainUid, message);
      setHistory((prev) => [
        {
          id: `${captainUid}-${Date.now()}`,
          captainUid,
          message,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      const messageText = err instanceof Error ? err.message : "Error notificando capitan";
      setError(messageText);
    }
  }

  const recentHistory = useMemo(() => history.slice(0, 20), [history]);

  return {
    notify,
    history: recentHistory,
    error,
    clearError: () => setError(null),
  };
}

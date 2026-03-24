"use client";

import { Bell } from "lucide-react";
import { UndoToast } from "@/src/presentation/components/feedback/UndoToast";

interface AdminNotificationsProps {
  deletedManeuversCount: number;
  hasDeletedBatch: boolean;
  deleteError: string | null;
  onUndoDelete: () => void;
  onCloseDeletedToast: () => void;
  onCloseDeleteError: () => void;
}

export function AdminNotifications({
  deletedManeuversCount,
  hasDeletedBatch,
  deleteError,
  onUndoDelete,
  onCloseDeletedToast,
  onCloseDeleteError,
}: AdminNotificationsProps) {
  return (
    <>
      {hasDeletedBatch ? (
        <UndoToast
          message={`${deletedManeuversCount} maniobra(s) eliminada(s)`}
          icon={<Bell className="h-4 w-4 text-white" />}
          onUndo={onUndoDelete}
          onClose={onCloseDeletedToast}
        />
      ) : null}

      {deleteError ? (
        <section className="fixed bottom-24 left-1/2 z-50 w-[min(92vw,560px)] -translate-x-1/2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">{deleteError}</p>
            <button
              onClick={onCloseDeleteError}
              className="rounded-md border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              Cerrar
            </button>
          </div>
        </section>
      ) : null}
    </>
  );
}

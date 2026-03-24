"use client";

import { Dispatch, SetStateAction, useCallback } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { DeletedBatch } from "@/src/presentation/views/admin/adminViewSupport";

type Args = {
  maneuvers: Maneuver[];
  selectedIds: Set<string>;
  deletedBatch: DeletedBatch | null;
  deleteManeuverRecord: (id: string) => Promise<void>;
  restoreManeuver: (payload: Omit<Maneuver, "id">) => Promise<void>;
  setDeletedBatch: Dispatch<SetStateAction<DeletedBatch | null>>;
  setDeleteError: Dispatch<SetStateAction<string | null>>;
  setPendingDeleteIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectedDetail: Dispatch<SetStateAction<Maneuver | null>>;
};

export function useAdminDeletionActions({
  maneuvers,
  selectedIds,
  deletedBatch,
  deleteManeuverRecord,
  restoreManeuver,
  setDeletedBatch,
  setDeleteError,
  setPendingDeleteIds,
  setSelectedIds,
  setSelectedDetail,
}: Args) {
  const removeManeuver = useCallback(
    async (id: string) => {
      const target = maneuvers.find((item) => item.id === id);
      if (target) {
        setDeletedBatch({ items: [target], expiresAt: Date.now() + 5000 });
      }
      setDeleteError(null);

      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setSelectedDetail(null);

      try {
        await deleteManeuverRecord(id);
      } catch (error) {
        console.error("Error eliminando maniobra", error);
        setDeletedBatch(null);
        const message = error instanceof Error ? error.message : "Error desconocido";
        setDeleteError(`No se pudo eliminar la maniobra (${id}). ${message}`);
      } finally {
        setPendingDeleteIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [
      deleteManeuverRecord,
      maneuvers,
      setDeleteError,
      setDeletedBatch,
      setPendingDeleteIds,
      setSelectedDetail,
      setSelectedIds,
    ]
  );

  const bulkDelete = useCallback(async () => {
    const selected = maneuvers.filter((item) => selectedIds.has(item.id));
    if (!selected.length) {
      return;
    }

    setDeletedBatch({ items: selected, expiresAt: Date.now() + 5000 });
    setDeleteError(null);

    const selectedIdSet = new Set(selected.map((item) => item.id));
    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      selected.forEach((item) => next.add(item.id));
      return next;
    });
    setSelectedIds(new Set());

    try {
      await Promise.all(selected.map((item) => deleteManeuverRecord(item.id)));
    } catch (error) {
      console.error("Error eliminando maniobras", error);
      setDeletedBatch(null);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setDeleteError(`No se pudieron eliminar ${selected.length} maniobras. ${message}`);
    } finally {
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        selectedIdSet.forEach((id) => next.delete(id));
        return next;
      });
    }
  }, [
    deleteManeuverRecord,
    maneuvers,
    selectedIds,
    setDeleteError,
    setDeletedBatch,
    setPendingDeleteIds,
    setSelectedIds,
  ]);

  const undoDelete = useCallback(async () => {
    if (!deletedBatch) {
      return;
    }

    await Promise.all(
      deletedBatch.items.map((item) => {
        const { id: _id, ...payload } = item;
        return restoreManeuver(payload);
      })
    );

    setDeletedBatch(null);
  }, [deletedBatch, restoreManeuver, setDeletedBatch]);

  return {
    removeManeuver,
    bulkDelete,
    undoDelete,
  };
}

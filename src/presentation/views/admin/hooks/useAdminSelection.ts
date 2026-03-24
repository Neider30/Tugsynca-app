"use client";

import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";

interface UseAdminSelectionParams {
  maneuvers: Maneuver[];
  isAdmin: boolean;
  onOpenDetail: (maneuver: Maneuver) => void;
}

export function useAdminSelection({ maneuvers, isAdmin, onOpenDetail }: UseAdminSelectionParams) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [touchSelectMode, setTouchSelectMode] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  function toggleSelection(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  function toggleSelectionInvert(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleSelectManeuver(id: string, event: MouseEvent<HTMLElement>) {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    // Si está activo el modo de selección táctil, seleccionar con un solo toque
    if (touchSelectMode && isAdmin) {
      event.stopPropagation();
      toggleSelection(id, !selectedIds.has(id));
      // Si ya no queda ninguna seleccionada, desactivar modo
      setTimeout(() => {
        setTouchSelectMode(selectedIds.size > 1 || (!selectedIds.has(id) && selectedIds.size > 0));
      }, 0);
      return;
    }

    if (isAdmin && selectedIds.size > 0) {
      event.stopPropagation();
      toggleSelection(id, !selectedIds.has(id));
      // Si ya no queda ninguna seleccionada, desactivar modo
      setTimeout(() => {
        setTouchSelectMode(selectedIds.size > 1 || (!selectedIds.has(id) && selectedIds.size > 0));
      }, 0);
      return;
    }

    if (isAdmin && (event.ctrlKey || event.metaKey)) {
      event.stopPropagation();
      toggleSelection(id, !selectedIds.has(id));
      setTimeout(() => {
        setTouchSelectMode(selectedIds.size > 1 || (!selectedIds.has(id) && selectedIds.size > 0));
      }, 0);
      return;
    }

    const maneuver = maneuvers.find((item) => item.id === id);
    if (maneuver) {
      onOpenDetail(maneuver);
    }
  }

  function startLongPressSelection(id: string) {
    if (!isAdmin) {
      return;
    }

    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([10, 20, 10]);
      }
      toggleSelectionInvert(id);
      setTouchSelectMode(true);
    }, 2000);
  }

  function stopLongPressSelection() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  return {
    selectedIds,
    setSelectedIds,
    toggleSelection,
    toggleSelectionInvert,
    toggleSelectManeuver,
    startLongPressSelection,
    stopLongPressSelection,
    touchSelectMode,
    setTouchSelectMode,
  };
}

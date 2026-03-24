"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays } from "date-fns";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { TugName } from "@/src/domain/entities/UserProfile";
import { db } from "@/src/infrastructure/firebase";
import {
  DEFAULT_SHIFT_SETTINGS,
  getCycleInfo,
  getNextSnapshots,
  getRotationSnapshot,
  ShiftSettings,
  ShiftZone,
} from "@/src/shared/rotation";
import { normalizeShiftSettings } from "@/src/presentation/views/admin/adminViewSupport";

export type ShiftSaveState = "idle" | "saving" | "success";

export function useAdminShifts() {
  const [showShiftsModal, setShowShiftsModal] = useState(false);
  const [shiftSettings, setShiftSettings] = useState<ShiftSettings>(DEFAULT_SHIFT_SETTINGS);
  const [persistedShiftSettings, setPersistedShiftSettings] = useState<ShiftSettings>(
    DEFAULT_SHIFT_SETTINGS
  );
  const [shiftSaveState, setShiftSaveState] = useState<ShiftSaveState>("idle");
  const [shiftEditMode, setShiftEditMode] = useState(false);
  const [shiftNow, setShiftNow] = useState(new Date());

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, "settings", "shifts"), (snapshot) => {
      if (!snapshot.exists()) {
        setPersistedShiftSettings(DEFAULT_SHIFT_SETTINGS);
        setShiftSettings(DEFAULT_SHIFT_SETTINGS);
        return;
      }

      const data = normalizeShiftSettings(snapshot.data() as ShiftSettings);
      setPersistedShiftSettings(data);
      setShiftSettings(data);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!showShiftsModal) {
      return;
    }

    setShiftSettings(persistedShiftSettings);
    setShiftSaveState("idle");
    setShiftEditMode(false);
    setShiftNow(new Date());
  }, [showShiftsModal, persistedShiftSettings]);

  useEffect(() => {
    if (!showShiftsModal) {
      return;
    }

    const timer = window.setInterval(() => {
      setShiftNow(new Date());
    }, 60000);

    return () => window.clearInterval(timer);
  }, [showShiftsModal]);

  const shiftDirty = useMemo(() => {
    return JSON.stringify(shiftSettings) !== JSON.stringify(persistedShiftSettings);
  }, [shiftSettings, persistedShiftSettings]);

  const shiftPreview = useMemo(() => getNextSnapshots(shiftSettings, new Date()), [shiftSettings]);

  const currentTurnStartDate = useMemo(() => {
    const { diffDays } = getCycleInfo(shiftSettings, shiftNow);
    const fullCycles = Math.floor(diffDays / 3);
    const start = new Date(`${shiftSettings.startDate}T00:00:00`);
    return addDays(start, fullCycles * 3);
  }, [shiftSettings, shiftNow]);

  const upcomingTurnSnapshots = useMemo(() => {
    // The first upcoming turn should be the next turn after the current, always at 08:00
    return Array.from({ length: 20 }, (_, index) => {
      const date = addDays(currentTurnStartDate, (index + 1) * 3);
      date.setHours(8, 0, 0, 0); // Ensure 08:00 for every snapshot
      return {
        turnNumber: index + 1,
        snapshot: getRotationSnapshot(shiftSettings, date),
      };
    });
  }, [currentTurnStartDate, shiftSettings]);

  async function saveShiftSettings() {
    if (!shiftDirty) {
      return;
    }

    setShiftSaveState("saving");

    try {
      const normalizedSettings = normalizeShiftSettings(shiftSettings);
      await setDoc(doc(db, "settings", "shifts"), normalizedSettings);
      setPersistedShiftSettings(normalizedSettings);
      setShiftSettings(normalizedSettings);
      setShiftSaveState("success");
      setShiftEditMode(false);

      window.setTimeout(() => {
        setShowShiftsModal(false);
        setShiftSaveState("idle");
      }, 2000);
    } catch {
      setShiftSaveState("idle");
    }
  }

  function openShiftsModal() {
    setShowShiftsModal(true);
  }

  function closeShiftsModal() {
    setShiftSettings(persistedShiftSettings);
    setShiftSaveState("idle");
    setShiftEditMode(false);
    setShowShiftsModal(false);
  }

  function toggleShiftEdit() {
    setShiftEditMode((prev) => !prev);
  }

  function cancelShiftEdit() {
    setShiftSettings(persistedShiftSettings);
    setShiftSaveState("idle");
    setShiftEditMode(false);
  }

  function changeShiftStartDate(value: string) {
    setShiftSettings((prev) => ({
      ...prev,
      startDate: value,
    }));
  }

  function changeShiftAssignment(tug: TugName, zone: ShiftZone) {
    setShiftSettings((prev) => ({
      ...prev,
      assignments: {
        ...prev.assignments,
        [tug]: zone,
      },
    }));
  }

  return {
    showShiftsModal,
    shiftSettings,
    shiftSaveState,
    shiftEditMode,
    currentTurnStartDate,
    shiftPreview,
    upcomingTurnSnapshots,
    shiftDirty,
    openShiftsModal,
    closeShiftsModal,
    toggleShiftEdit,
    cancelShiftEdit,
    changeShiftStartDate,
    changeShiftAssignment,
    saveShiftSettings,
  };
}

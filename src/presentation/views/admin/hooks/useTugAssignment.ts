"use client";

import { useCallback } from "react";
import { format } from "date-fns";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { TugName } from "@/src/domain/entities/UserProfile";
import {
  ShiftSettings,
  getRotationDateKeyFromSchedule,
  getZoneForTerminal,
  getZoneForTug,
} from "@/src/shared/rotation";
import { GPC_TUGS } from "@/src/presentation/views/admin/adminViewSupport";

export function useTugAssignment(shiftSettings: ShiftSettings) {
  const getShiftDateKey = useCallback((dateStr: string, timeStr: string): string => {
    if (!dateStr) {
      return format(new Date(), "yyyy-MM-dd");
    }

    return getRotationDateKeyFromSchedule(dateStr, timeStr);
  }, []);

  const resolveTugsForManeuver = useCallback(
    (dateStr: string, timeStr: string, terminal: string, tugCount: number): TugName[] => {
      // Use the real scheduled date and time for rotation (not always 00:00)
      const dateRef = new Date(`${dateStr}T${timeStr || "00:00"}:00`);
      const byZone = GPC_TUGS.reduce<Record<"SPRC" | "CTC" | "BARCAZA", TugName[]>>(
        (acc, tug) => {
          const zone = getZoneForTug(shiftSettings, tug, dateRef);
          acc[zone].push(tug);
          return acc;
        },
        { SPRC: [], CTC: [], BARCAZA: [] }
      );

      if (tugCount >= 3) {
        // Always assign all three tugs (SPRC, CTC, BARCAZA)
        return [...GPC_TUGS];
      }

      if (tugCount === 2) {
        // Always assign SPRC and CTC tugs, regardless of terminal
        // Find the tug assigned to SPRC and the one to CTC for the date
        const sprcTug = byZone.SPRC[0] || GPC_TUGS[0];
        const ctcTug = byZone.CTC[0] || GPC_TUGS[1];
        return [sprcTug, ctcTug];
      }

      // For 1 tug, assign by terminal/zone as before
      const targetZone = getZoneForTerminal(terminal);
      const preferred = byZone[targetZone][0];
      return [preferred ?? GPC_TUGS[0]];
    },
    [getShiftDateKey, shiftSettings]
  );

  const resolveBargeTugByShift = useCallback(
    (dateStr: string, timeStr: string): TugName => {
      // Use the real scheduled date and time for rotation
      const dateRef = new Date(`${dateStr}T${timeStr || "00:00"}:00`);
      const inBargeZone = GPC_TUGS.find(
        (tug) => getZoneForTug(shiftSettings, tug, dateRef) === "BARCAZA"
      );
      return inBargeZone ?? "DON ANIBAL";
    },
    [shiftSettings]
  );

  const calculateShiftRotation = useCallback(
    (dateStr: string, terminal: string, timeStr = "08:00"): TugName => {
      return resolveTugsForManeuver(dateStr, timeStr, terminal, 1)[0];
    },
    [resolveTugsForManeuver]
  );

  const resolveEditTugByShift = useCallback(
    (item: Maneuver, dateStr: string, timeStr: string, terminal: string): TugName => {
      if (!dateStr || !timeStr) {
        return item.tug;
      }

      if (item.type === "movimiento_barcaza") {
        return resolveBargeTugByShift(dateStr, timeStr);
      }

      if (!terminal) {
        return item.tug;
      }

      return resolveTugsForManeuver(dateStr, timeStr, terminal, 1)[0];
    },
    [resolveBargeTugByShift, resolveTugsForManeuver]
  );

  const resolveTugForManeuverByShift = useCallback(
    (item: Maneuver, overrides?: { dateStr?: string; timeStr?: string; terminal?: string }): TugName => {
      const date = new Date(item.scheduledAt);
      const dateStr = format(date, "yyyy-MM-dd");
      const timeStr = format(date, "HH:mm");

      return resolveEditTugByShift(
        item,
        overrides?.dateStr ?? dateStr,
        overrides?.timeStr ?? timeStr,
        overrides?.terminal ?? item.terminal ?? ""
      );
    },
    [resolveEditTugByShift]
  );

  const buildScheduledIso = useCallback((dateStr: string, timeStr: string): string => {
    return new Date(`${dateStr}T${timeStr}`).toISOString();
  }, []);

  return {
    getShiftDateKey,
    resolveTugsForManeuver,
    resolveBargeTugByShift,
    calculateShiftRotation,
    resolveEditTugByShift,
    resolveTugForManeuverByShift,
    buildScheduledIso,
  };
}

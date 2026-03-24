import { addDays, differenceInCalendarDays, format, subDays } from "date-fns";
import { TugName } from "@/src/domain/entities/UserProfile";

const ROTATION_CHANGE_HOUR = 8;

export type ShiftZone = "SPRC" | "CTC" | "BARCAZA";

export interface ShiftSettings {
  startDate: string; // yyyy-MM-dd
  assignments: Record<TugName, ShiftZone>;
}

export interface RotationSnapshot {
  date: Date;
  dateKey: string;
  cycle: number;
  dayInCycle: number;
  byTug: Record<TugName, ShiftZone>;
}

export const SHIFT_ZONES: ShiftZone[] = ["SPRC", "CTC", "BARCAZA"];

export const DEFAULT_SHIFT_SETTINGS: ShiftSettings = {
  startDate: "2026-02-13",
  assignments: {
    "GPC TESORO": "SPRC",
    "GPC BARU": "CTC",
    "GPC ROSARIO": "BARCAZA",
    "DON ANIBAL": "BARCAZA",
  },
};

export const TERMINAL_ZONE_MAP: Record<string, ShiftZone> = {
  SPRC: "SPRC",
  CTC: "CTC",
  "PTO BAHIA": "CTC",
  COMPAS: "SPRC",
  CAYAO: "CTC",
  EDURBE: "SPRC",
  MARDIQUE: "CTC",
};

export function normalizeTerminalKey(terminal: string): string {
  return terminal
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

export function getZoneForTerminal(terminal: string): ShiftZone {
  return TERMINAL_ZONE_MAP[normalizeTerminalKey(terminal)] ?? "CTC";
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function getEffectiveRotationDate(date: Date): Date {
  const adjusted = date.getHours() < ROTATION_CHANGE_HOUR ? subDays(date, 1) : date;
  return new Date(adjusted.getFullYear(), adjusted.getMonth(), adjusted.getDate());
}

export function getRotationDateKeyFromSchedule(dateStr: string, timeStr: string): string {
  const source = new Date(`${dateStr}T${timeStr || "00:00"}:00`);
  return format(getEffectiveRotationDate(source), "yyyy-MM-dd");
}

export function getCycleInfo(settings: ShiftSettings, date: Date): { cycle: number; dayInCycle: number; diffDays: number } {
  const start = parseDateKey(settings.startDate);
  const target = getEffectiveRotationDate(date);
  const diffDays = differenceInCalendarDays(target, start);
  const cycle = ((Math.floor(diffDays / 3) % 3) + 3) % 3;
  const dayInCycle = ((diffDays % 3) + 3) % 3;

  return { cycle, dayInCycle, diffDays };
}

export function getZoneForTug(settings: ShiftSettings, tug: TugName, date: Date): ShiftZone {
  if (tug === "DON ANIBAL") {
    // DON ANIBAL stays dedicated to barge operations.
    return "BARCAZA";
  }

  const baseZone = settings.assignments[tug] ?? "SPRC";
  const { cycle } = getCycleInfo(settings, date);
  const baseIndex = SHIFT_ZONES.indexOf(baseZone);
  return SHIFT_ZONES[(baseIndex + cycle) % SHIFT_ZONES.length];
}

export function getRotationSnapshot(settings: ShiftSettings, date: Date): RotationSnapshot {
  const { cycle, dayInCycle } = getCycleInfo(settings, date);
  const byTug = {
    "GPC TESORO": getZoneForTug(settings, "GPC TESORO", date),
    "GPC BARU": getZoneForTug(settings, "GPC BARU", date),
    "GPC ROSARIO": getZoneForTug(settings, "GPC ROSARIO", date),
    "DON ANIBAL": getZoneForTug(settings, "DON ANIBAL", date),
  } as Record<TugName, ShiftZone>;

  return {
    date,
    dateKey: format(date, "yyyy-MM-dd"),
    cycle,
    dayInCycle,
    byTug,
  };
}

export function getNextSnapshots(settings: ShiftSettings, baseDate: Date): {
  current: RotationSnapshot;
  plus3: RotationSnapshot;
  plus6: RotationSnapshot;
} {
  const current = getRotationSnapshot(settings, baseDate);
  const plus3 = getRotationSnapshot(settings, addDays(baseDate, 3));
  const plus6 = getRotationSnapshot(settings, addDays(baseDate, 6));

  return { current, plus3, plus6 };
}

export function suggestTugForTerminal(settings: ShiftSettings, dateKey: string, terminal: string): TugName {
  const date = parseDateKey(dateKey);
  date.setHours(ROTATION_CHANGE_HOUR, 0, 0, 0);
  const targetZone = getZoneForTerminal(terminal);

  if (targetZone === "BARCAZA") {
    return "DON ANIBAL";
  }

  const tugs: TugName[] = ["GPC TESORO", "GPC BARU", "GPC ROSARIO"];

  const match = tugs.find((tug) => getZoneForTug(settings, tug, date) === targetZone);
  return match ?? "GPC TESORO";
}

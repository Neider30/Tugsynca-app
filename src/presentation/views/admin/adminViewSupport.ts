import { addHours, format } from "date-fns";
import { Maneuver, ManeuverType } from "@/src/domain/entities/Maneuver";
import { ShipType } from "@/src/domain/entities/Ship";
import { TugName } from "@/src/domain/entities/UserProfile";
import { DEFAULT_SHIFT_SETTINGS, ShiftSettings } from "@/src/shared/rotation";

export type AdminViewMode = "day" | "week" | "month" | "general";
export type CreateMode = "buque" | "barcaza";
export type ShiftSaveState = "idle" | "saving" | "success";

export const ADMIN_VIEW_MODE_OPTIONS_DESKTOP: Array<[AdminViewMode, string]> = [
  ["day", "Dia"],
  ["week", "Semana"],
  ["month", "Mes"],
  ["general", "General"],
];

export const ADMIN_VIEW_MODE_OPTIONS_MOBILE: Array<[AdminViewMode, string]> = [
  ["general", "General"],
  ["day", "Dia"],
  ["week", "Semana"],
  ["month", "Mes"],
];

export interface DeletedBatch {
  items: Maneuver[];
  expiresAt: number;
}

export interface ManeuverDraft {
  mode: CreateMode;
  tug: TugName | "";
  tugMode: "auto" | "manual";
  tugCount: number;
  movementType: "" | "intraterminal" | "cambio_muelle";
  agency: string;
  service: string;
  vesselName: string;
  type: ManeuverType | "";
  terminal: string;
  terminalTo: string;
  scheduledDate: string;
  scheduledTime: string;
  notes: string;
  captainUid: string;
  captainName?: string;
}

export const GPC_TUGS: TugName[] = ["GPC TESORO", "GPC BARU", "GPC ROSARIO"];
export const terminals = ["CTC", "SPRC", "PTO BAHIA", "COMPAS", "CAYAO", "EDURBE", "MARDIQUE"];
export const bargeTerminalOptions = ["SPRC", "CTC"] as const;
export const bargeNames = ["NEWFOUNDLAND SPIRIT I", "INTERCOASTAL I"];
export const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"];
export const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const defaultDraft: ManeuverDraft = {
  mode: "buque",
  tug: "",
  tugMode: "auto",
  tugCount: 1,
  movementType: "",
  agency: "",
  service: "",
  vesselName: "",
  type: "",
  terminal: "",
  terminalTo: "",
  scheduledDate: "",
  scheduledTime: "",
  notes: "",
  captainUid: "",
};

export function resetCreateDraft(): ManeuverDraft {
  return { ...defaultDraft };
}

export function calculateRequiredTugs(type: ShipType, lengthMeters: number): number {
  if (type === "Crucero") {
    return lengthMeters >= 300 ? 2 : 1;
  }

  if (lengthMeters < 200) {
    return 1;
  }

  if (lengthMeters < 300) {
    return 2;
  }

  return 3;
}

export function normalizeShiftSettings(settings: ShiftSettings): ShiftSettings {
  return {
    ...settings,
    assignments: {
      ...DEFAULT_SHIFT_SETTINGS.assignments,
      ...settings.assignments,
      "DON ANIBAL": "BARCAZA",
    },
  };
}

export function obtenerNombreDia(fecha: Date): string {
  return DIAS_SEMANA[fecha.getDay()];
}

export function parseYMD(value: string): Date {
  const [y, m, d] = value.split("-").map((item) => Number(item));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toYMD(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export function getManeuverStart(item: Maneuver): Date {
  return new Date(item.scheduledAt);
}

export function getManeuverDateYmd(item: Maneuver): string {
  return toYMD(getManeuverStart(item));
}

export function getManeuverStartTime(item: Maneuver): string {
  return format(getManeuverStart(item), "HH:mm");
}

export function getManeuverEndTime(item: Maneuver): string {
  if (item.estimatedEndAt) {
    return format(new Date(item.estimatedEndAt), "HH:mm");
  }

  const start = getManeuverStart(item);
  return format(addHours(start, 1), "HH:mm");
}

export function calculateEndTimeFromHHmm(time: string): string {
  if (!time || !time.includes(":")) {
    return "";
  }

  const [hoursRaw, minutesRaw] = time.split(":");
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return "";
  }

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return format(addHours(date, 1), "HH:mm");
}

export function groupManeuversByDay(maneuversList: Maneuver[]): Record<string, Maneuver[]> {
  return maneuversList.reduce<Record<string, Maneuver[]>>((acc, item) => {
    const key = getManeuverDateYmd(item);
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(item);
    return acc;
  }, {});
}

export function renderLocationForManeuver(item: Maneuver): string {
  if (item.type === "movimiento_barcaza") {
    if (item.terminalTo) {
      return `INTRATERMINAL (${item.terminal ?? "N/A"} -> ${item.terminalTo})`;
    }

    return `CAMBIO DE MUELLE - ${item.terminal ?? "N/A"}`;
  }

  return item.terminal ?? "N/A";
}

import { TugName } from "./UserProfile";

export type ManeuverType = "atraque" | "desatraque" | "movimiento_barcaza";
export type ManeuverStatus = "programada" | "en_curso" | "completada";

export interface Maneuver {
  id: string;
  agency: string;
  service: string;
  vesselName: string;
  type: ManeuverType;
  tug: TugName;
  captainUid?: string;
  captainName?: string;
  scheduledAt: string;
  estimatedEndAt?: string;
  actualStart?: string;
  actualEnd?: string;
  durationMinutes?: number;
  startedAt?: string;
  finishedAt?: string;
  pilotName?: string;
  terminal?: string;
  terminalTo?: string;
  notes?: string;
  status: ManeuverStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  groupId?: string; // Maneuvers with same groupId are logically grouped
}

import { TugName } from "./UserProfile";

export type ConsolidatedStatus = "pending" | "approved" | "rejected";
export type ConsolidatedMaterialStatus = "pending" | "approved" | "rejected";

export interface ConsolidatedMaterialItem {
  id: string;
  name: string;
  status: ConsolidatedMaterialStatus;
  materialId?: string;
}

export interface ConsolidatedReport {
  id: string;
  captainUid: string;
  captainName: string;
  tug: TugName;
  month: string; // yyyy-MM
  materials: ConsolidatedMaterialItem[];
  maneuverIds: string[];
  totalManeuvers: number;
  totalHours: number;
  status: ConsolidatedStatus;
  submittedAt: string;
  updatedAt: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  notes?: string;
}

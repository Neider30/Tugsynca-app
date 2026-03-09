import { ConsolidatedReport, ConsolidatedStatus } from "../entities/ConsolidatedReport";

export interface ConsolidatedReportRepository {
  subscribeAll(callback: (items: ConsolidatedReport[]) => void): () => void;
  subscribeByCaptain(captainUid: string, callback: (items: ConsolidatedReport[]) => void): () => void;
  upsertMonthly(
    payload: Omit<
      ConsolidatedReport,
      "id" | "submittedAt" | "updatedAt" | "reviewedByUid" | "reviewedAt"
    >
  ): Promise<string>;
  updateStatus(
    id: string,
    status: ConsolidatedStatus,
    reviewerUid: string,
    notes?: string
  ): Promise<void>;
  updateMaterialStatus(
    id: string,
    itemId: string,
    status: "approved" | "rejected",
    reviewerUid: string,
    materialId?: string
  ): Promise<void>;
}

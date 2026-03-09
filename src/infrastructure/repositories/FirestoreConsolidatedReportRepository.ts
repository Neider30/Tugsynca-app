import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ConsolidatedMaterialStatus,
  ConsolidatedReport,
  ConsolidatedStatus,
} from "@/src/domain/entities/ConsolidatedReport";
import { ConsolidatedReportRepository } from "@/src/domain/repositories/ConsolidatedReportRepository";
import { db } from "@/src/infrastructure/firebase";

const collectionRef = collection(db, "consolidados");

function mapSnapshot(docItem: { id: string; data: () => unknown }): ConsolidatedReport {
  return {
    id: docItem.id,
    ...(docItem.data() as Omit<ConsolidatedReport, "id">),
  };
}

export class FirestoreConsolidatedReportRepository
  implements ConsolidatedReportRepository
{
  subscribeAll(callback: (items: ConsolidatedReport[]) => void): () => void {
    const q = query(collectionRef, orderBy("submittedAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      callback(snapshot.docs.map(mapSnapshot));
    });
  }

  subscribeByCaptain(
    captainUid: string,
    callback: (items: ConsolidatedReport[]) => void
  ): () => void {
    const q = query(collectionRef, where("captainUid", "==", captainUid));

    return onSnapshot(q, (snapshot) => {
      const sorted = snapshot.docs
        .map(mapSnapshot)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

      callback(sorted);
    });
  }

  async upsertMonthly(
    payload: Omit<
      ConsolidatedReport,
      "id" | "submittedAt" | "updatedAt" | "reviewedByUid" | "reviewedAt"
    >
  ): Promise<string> {
    const id = `${payload.captainUid}_${payload.month}`;
    const now = new Date().toISOString();

    await setDoc(
      doc(db, "consolidados", id),
      {
        ...payload,
        status: "pending",
        submittedAt: now,
        updatedAt: now,
        reviewedByUid: null,
        reviewedAt: null,
      },
      { merge: true }
    );

    return id;
  }

  async updateStatus(
    id: string,
    status: ConsolidatedStatus,
    reviewerUid: string,
    notes?: string
  ): Promise<void> {
    await updateDoc(doc(db, "consolidados", id), {
      status,
      reviewedByUid: reviewerUid,
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: notes ?? "",
    });
  }

  async updateMaterialStatus(
    id: string,
    itemId: string,
    status: ConsolidatedMaterialStatus,
    reviewerUid: string,
    materialId?: string
  ): Promise<void> {
    const targetRef = doc(db, "consolidados", id);
    const snap = await getDoc(targetRef);
    if (!snap.exists()) {
      return;
    }

    const data = snap.data() as ConsolidatedReport;
    const nextItems = (data.materials ?? []).map((item) =>
      item.id === itemId ? { ...item, status, materialId: materialId ?? item.materialId } : item
    );

    await updateDoc(targetRef, {
      materials: nextItems,
      updatedAt: new Date().toISOString(),
      reviewedByUid: reviewerUid,
    });
  }
}

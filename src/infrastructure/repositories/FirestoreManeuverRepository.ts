import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { Maneuver, ManeuverStatus } from "@/src/domain/entities/Maneuver";
import { ManeuverRepository } from "@/src/domain/repositories/ManeuverRepository";
import { db } from "@/src/infrastructure/firebase";

const collectionRef = collection(db, "maneuvers");

function removeUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined)
  ) as T;
}

function mapSnapshot(docItem: { id: string; data: () => unknown }): Maneuver {
  const rawData = docItem.data() as Record<string, unknown>;
  const raw = rawData as Omit<Maneuver, "id">;
  const rawStatus = typeof rawData.status === "string" ? rawData.status : undefined;
  const rawActualStart = typeof rawData.actualStart === "string" ? rawData.actualStart : undefined;
  const rawActualEnd = typeof rawData.actualEnd === "string" ? rawData.actualEnd : undefined;

  const normalizedStatus: ManeuverStatus =
    rawStatus === "finalizada"
      ? "completada"
      : rawStatus === "programada" || rawStatus === "en_curso" || rawStatus === "completada"
        ? rawStatus
        : "programada";

  return {
    ...raw,
    id: docItem.id,
    status: normalizedStatus,
    actualStart: rawActualStart ?? raw.startedAt,
    actualEnd: rawActualEnd ?? raw.finishedAt,
  };
}

export class FirestoreManeuverRepository implements ManeuverRepository {
  subscribeAll(callback: (items: Maneuver[]) => void): () => void {
    const q = query(collectionRef, orderBy("scheduledAt", "asc"));
    return onSnapshot(q, (snapshot) => {
      callback(snapshot.docs.map(mapSnapshot));
    });
  }

  subscribeByCaptain(captainUid: string, callback: (items: Maneuver[]) => void): () => void {
    // Avoid composite index requirement (captainUid + scheduledAt) by sorting client-side.
    const q = query(collectionRef, where("captainUid", "==", captainUid));
    return onSnapshot(q, (snapshot) => {
      const sorted = snapshot.docs
        .map(mapSnapshot)
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

      callback(sorted);
    });
  }

  async create(item: Omit<Maneuver, "id">): Promise<string> {
    const { id: _ignoredId, ...payloadWithoutId } = item as Omit<Maneuver, "id"> & { id?: string };
    const ref = await addDoc(collectionRef, removeUndefined(payloadWithoutId as Record<string, unknown>));
    return ref.id;
  }

  async update(id: string, patch: Partial<Maneuver>): Promise<void> {
    await updateDoc(doc(db, "maneuvers", id), {
      ...removeUndefined(patch as Record<string, unknown>),
      updatedAt: new Date().toISOString(),
    });
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(db, "maneuvers", id));
  }

  async updateStatus(id: string, status: ManeuverStatus, timestampIso: string): Promise<void> {
    const patch: Record<string, string> = {
      status,
      updatedAt: new Date().toISOString(),
    };

    if (status === "en_curso") {
      patch.startedAt = timestampIso;
      patch.actualStart = timestampIso;
    }

    if (status === "completada") {
      patch.finishedAt = timestampIso;
      patch.actualEnd = timestampIso;
    }

    await updateDoc(doc(db, "maneuvers", id), patch);
  }
}

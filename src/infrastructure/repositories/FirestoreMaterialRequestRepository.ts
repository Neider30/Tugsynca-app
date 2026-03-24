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
import {
  MaterialCatalogItem,
  MaterialClassification,
  MaterialRequest,
  MaterialRequestStatus,
  QuantityUnit,
} from "@/src/domain/entities/MaterialRequest";
import { MaterialRequestRepository } from "@/src/domain/repositories/MaterialRequestRepository";
import { db } from "@/src/infrastructure/firebase";

const collectionRef = collection(db, "material_requests");
const catalogCollectionRef = collection(db, "materials");

const allowedClassifications = new Set<MaterialClassification>([
  "consumible",
  "epp_y_salvamento",
  "herramientas",
  "aseo_y_cafeteria",
  "papeleria",
]);

const allowedUnits = new Set<QuantityUnit>(["UND", "KG", "PACA", "CUNETE", "LITRO", "PAR", "PAQ", "MTS"]);

const allowedStatuses = new Set<MaterialRequestStatus>([
  "PENDIENTE DE T",
  "EAPROB",
  "APROBADO",
  "CANCELADO",
  "ABORDO",
]);

function normalizeText(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number") {
    return String(value);
  }

  return "";
}

function normalizeClassification(value: unknown): MaterialClassification {
  const normalized = normalizeText(value).toLowerCase();

  if (allowedClassifications.has(normalized as MaterialClassification)) {
    return normalized as MaterialClassification;
  }

  if (normalized.includes("aseo") || normalized.includes("cafeter")) {
    return "aseo_y_cafeteria";
  }

  if (normalized.includes("papeler")) {
    return "papeleria";
  }

  if (normalized.includes("herramient")) {
    return "herramientas";
  }

  if (normalized.includes("epp") || normalized.includes("salvament")) {
    return "epp_y_salvamento";
  }

  if (normalized.includes("consum")) {
    return "consumible";
  }

  return "consumible";
}

function normalizeStatus(value: unknown): MaterialRequestStatus {
  const normalized = normalizeText(value).toUpperCase();

  if (allowedStatuses.has(normalized as MaterialRequestStatus)) {
    return normalized as MaterialRequestStatus;
  }

  return "PENDIENTE DE T";
}

function normalizeQuantityUnit(value: unknown): QuantityUnit {
  const normalized = normalizeText(value).toUpperCase();

  if (normalized === "CUÑETE") {
    return "CUNETE";
  }

  if (allowedUnits.has(normalized as QuantityUnit)) {
    return normalized as QuantityUnit;
  }

  return "UND";
}

function toMaterialRequest(id: string, data: Record<string, unknown>): MaterialRequest {
  return {
    id,
    requesterUid: typeof data.requesterUid === "string" ? data.requesterUid : "",
    requesterName: typeof data.requesterName === "string" ? data.requesterName : "",
    tug: typeof data.tug === "string" ? data.tug : "SIN TUG",
    materialName: typeof data.materialName === "string" ? data.materialName : "",
    part: normalizeText(data.part),
    quantity: typeof data.quantity === "number" ? data.quantity : 0,
    quantityUnit: normalizeQuantityUnit(data.quantityUnit),
    classification: normalizeClassification(data.classification),
    sentDate: typeof data.sentDate === "string" ? data.sentDate : new Date().toISOString().slice(0, 10),
    status: normalizeStatus(data.status),
    materialRequestNumber: typeof data.materialRequestNumber === "string" ? data.materialRequestNumber : null,
    updatedByUid: typeof data.updatedByUid === "string" ? data.updatedByUid : null,
    observations: typeof data.observations === "string" ? data.observations : "",
    createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
  };
}

function toCatalogItem(id: string, data: Record<string, unknown>): MaterialCatalogItem {
  const name = typeof data.name === "string" ? data.name : "";
  const normalizedFromName = name.trim().toLowerCase();

  return {
    id,
    name,
    part:
      normalizeText(data.part)
        ? normalizeText(data.part)
        : normalizeText(data.partNumber)
          ? normalizeText(data.partNumber)
          : "",
    classification: normalizeClassification(data.classification),
    nameNormalized:
      typeof data.nameNormalized === "string" ? data.nameNormalized : normalizedFromName,
  };
}

function toTimestampMs(value: string): number {
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export class FirestoreMaterialRequestRepository implements MaterialRequestRepository {
  async create(item: Omit<MaterialRequest, "id">): Promise<string> {
    const docRef = await addDoc(collectionRef, item);
    return docRef.id;
  }

  async remove(id: string): Promise<void> {
    const ref = doc(db, "material_requests", id);
    await deleteDoc(ref);
  }

  subscribeByRequester(uid: string, callback: (items: MaterialRequest[]) => void): () => void {
    const q = query(collectionRef, where("requesterUid", "==", uid));
    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs
        .map((item) => toMaterialRequest(item.id, item.data() as Record<string, unknown>))
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

      callback(items);
    });
  }

  subscribeAll(callback: (items: MaterialRequest[]) => void): () => void {
    const q = query(collectionRef, orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      callback(
        snapshot.docs.map((item) => toMaterialRequest(item.id, item.data() as Record<string, unknown>))
      );
    });
  }

  subscribeCatalog(callback: (items: MaterialCatalogItem[]) => void): () => void {
    return onSnapshot(catalogCollectionRef, (snapshot) => {
      const items = snapshot.docs
        .map((item) => toCatalogItem(item.id, item.data() as Record<string, unknown>))
        .filter((item) => item.name.trim().length > 0)
        .sort((a, b) => a.name.localeCompare(b.name));

      callback(items);
    });
  }

  async updateTracking(
    id: string,
    payload: {
      status: MaterialRequestStatus;
      materialRequestNumber: string | null;
      updatedByUid: string;
    }
  ): Promise<void> {
    const ref = doc(db, "material_requests", id);
    await updateDoc(ref, {
      status: payload.status,
      materialRequestNumber: payload.materialRequestNumber,
      updatedByUid: payload.updatedByUid,
      updatedAt: new Date().toISOString(),
    });
  }

  async updateObservations(id: string, observations: string, updatedByUid: string): Promise<void> {
    const ref = doc(db, "material_requests", id);
    await updateDoc(ref, {
      observations,
      updatedByUid,
      updatedAt: new Date().toISOString(),
    });
  }
}

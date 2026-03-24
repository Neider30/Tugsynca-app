import {
  MaterialCatalogItem,
  MaterialRequest,
  MaterialRequestStatus,
} from "../entities/MaterialRequest";

export interface MaterialRequestRepository {
  create(item: Omit<MaterialRequest, "id">): Promise<string>;
  remove(id: string): Promise<void>;
  subscribeByRequester(uid: string, callback: (items: MaterialRequest[]) => void): () => void;
  subscribeAll(callback: (items: MaterialRequest[]) => void): () => void;
  subscribeCatalog(callback: (items: MaterialCatalogItem[]) => void): () => void;
  updateTracking(
    id: string,
    payload: {
      status: MaterialRequestStatus;
      materialRequestNumber: string | null;
      updatedByUid: string;
    }
  ): Promise<void>;
  updateObservations(id: string, observations: string, updatedByUid: string): Promise<void>;
}

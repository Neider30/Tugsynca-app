import { MaterialRequest } from "../entities/MaterialRequest";

export interface MaterialRequestRepository {
  create(item: Omit<MaterialRequest, "id">): Promise<string>;
  subscribeByRequester(uid: string, callback: (items: MaterialRequest[]) => void): () => void;
}

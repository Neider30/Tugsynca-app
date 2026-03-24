import { addDoc, collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { MaterialRequest } from "@/src/domain/entities/MaterialRequest";
import { MaterialRequestRepository } from "@/src/domain/repositories/MaterialRequestRepository";
import { db } from "@/src/infrastructure/firebase";

const collectionRef = collection(db, "material_requests");

export class FirestoreMaterialRequestRepository implements MaterialRequestRepository {
  async create(item: Omit<MaterialRequest, "id">): Promise<string> {
    const docRef = await addDoc(collectionRef, item);
    return docRef.id;
  }

  subscribeByRequester(uid: string, callback: (items: MaterialRequest[]) => void): () => void {
    const q = query(collectionRef, where("requesterUid", "==", uid), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...(item.data() as Omit<MaterialRequest, "id">),
        }))
      );
    });
  }
}

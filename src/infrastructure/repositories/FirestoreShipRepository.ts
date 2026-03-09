import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { Ship } from "@/src/domain/entities/Ship";
import { db } from "@/src/infrastructure/firebase";

const collectionRef = collection(db, "ships");

export class FirestoreShipRepository {
  subscribeAll(callback: (items: Ship[]) => void): () => void {
    const q = query(collectionRef, orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Ship, "id">),
        }))
      );
    });
  }

  async create(item: Omit<Ship, "id">): Promise<string> {
    const docRef = await addDoc(collectionRef, item);
    return docRef.id;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(db, "ships", id));
  }
}

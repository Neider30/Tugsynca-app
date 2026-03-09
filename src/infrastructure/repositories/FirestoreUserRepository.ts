import { collection, onSnapshot, query, where } from "firebase/firestore";
import { UserProfile, UserRole } from "@/src/domain/entities/UserProfile";
import { UserRepository } from "@/src/domain/repositories/UserRepository";
import { db } from "@/src/infrastructure/firebase";

const usersCollection = collection(db, "users");

export class FirestoreUserRepository implements UserRepository {
  subscribeByRole(role: UserRole, callback: (users: UserProfile[]) => void): () => void {
    const q = query(usersCollection, where("role", "==", role));
    return onSnapshot(q, (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          uid: item.id,
          ...(item.data() as Omit<UserProfile, "uid">),
        }))
      );
    });
  }
}

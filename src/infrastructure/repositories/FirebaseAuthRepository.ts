import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  User,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { AuthRepository } from "@/src/domain/repositories/AuthRepository";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { auth, db } from "@/src/infrastructure/firebase";

export class FirebaseAuthRepository implements AuthRepository {
  async ensurePersistence(): Promise<void> {
    await setPersistence(auth, browserLocalPersistence);
  }

  async signIn(email: string, password: string): Promise<User> {
    await this.ensurePersistence();
    const result = await signInWithEmailAndPassword(auth, email, password);
    if (typeof window !== "undefined") {
      localStorage.setItem("tugsync:lastEmail", email);
    }
    return result.user;
  }

  async signUp(input: {
    fullName: string;
    email: string;
    password: string;
    role: UserProfile["role"];
  }): Promise<User> {
    await this.ensurePersistence();

    const credential = await createUserWithEmailAndPassword(auth, input.email, input.password);

    await setDoc(doc(db, "users", credential.user.uid), {
      uid: credential.user.uid,
      email: input.email,
      fullName: input.fullName,
      name: input.fullName,
      role: input.role,
      createdAt: new Date().toISOString(),
      active: true,
    });

    if (typeof window !== "undefined") {
      localStorage.setItem("tugsync:lastEmail", input.email);
    }

    return credential.user;
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email);
  }

  async signOut(): Promise<void> {
    await signOut(auth);
  }

  onAuthStateChanged(callback: (user: User | null) => void): () => void {
    return onAuthStateChanged(auth, callback);
  }

  async getProfile(uid: string): Promise<UserProfile | null> {
    const snapshot = await getDoc(doc(db, "users", uid));
    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data() as Partial<UserProfile> & { name?: string };

    return {
      uid,
      email: data.email ?? auth.currentUser?.email ?? "",
      role: data.role ?? "capitan",
      fullName: data.fullName ?? data.name ?? "Usuario TugSync",
      tug: data.tug,
    };
  }
}

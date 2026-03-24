import { User } from "firebase/auth";
import { UserRole } from "../entities/UserProfile";
import { UserProfile } from "../entities/UserProfile";

export interface AuthRepository {
  ensurePersistence(): Promise<void>;
  signIn(email: string, password: string): Promise<User>;
  signUp(input: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<User>;
  sendPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
  onAuthStateChanged(callback: (user: User | null) => void): () => void;
  getProfile(uid: string): Promise<UserProfile | null>;
}

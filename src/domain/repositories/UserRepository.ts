import { UserProfile, UserRole } from "../entities/UserProfile";

export interface UserRepository {
  subscribeByRole(role: UserRole, callback: (users: UserProfile[]) => void): () => void;
}

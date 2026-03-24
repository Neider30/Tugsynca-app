"use client";

import { UserProfile } from "@/src/domain/entities/UserProfile";
import { AdminView as AdminOrchestratorView } from "@/src/presentation/views/admin/AdminView";

export function AdminView({
  currentUser,
  onLogout,
}: {
  currentUser: UserProfile;
  onLogout: () => Promise<void>;
}) {
  return <AdminOrchestratorView currentUser={currentUser} onLogout={onLogout} />;
}

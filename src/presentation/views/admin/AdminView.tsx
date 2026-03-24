"use client";

import { UserProfile } from "@/src/domain/entities/UserProfile";
import { AdminManeuvering } from "@/src/presentation/views/admin/components/AdminManeuvering";

interface AdminViewProps {
  currentUser: UserProfile;
  onLogout: () => Promise<void>;
}

export function AdminView({ currentUser, onLogout }: AdminViewProps) {
  return <AdminManeuvering currentUser={currentUser} onLogout={onLogout} />;
}

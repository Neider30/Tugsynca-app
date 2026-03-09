"use client";

import { UserProfile } from "@/src/domain/entities/UserProfile";
import { AdminView } from "@/src/presentation/views/AdminView";
import { getUnifiedViewPolicy } from "@/src/presentation/views/shared/unifiedViewPolicy";

interface UnifiedOperationsViewProps {
  currentUser: UserProfile;
  onLogout: () => Promise<void>;
}

export function UnifiedOperationsView({
  currentUser,
  onLogout,
}: UnifiedOperationsViewProps) {
  // Centralized role policy to keep role-based view rules outside AdminView.
  const policy = getUnifiedViewPolicy(currentUser.role);

  return (
    <div data-role-mode={policy.turnosReadOnly ? "read-only" : "admin"} className="h-full min-h-0 overflow-hidden">
      <AdminView currentUser={currentUser} onLogout={onLogout} />
    </div>
  );
}

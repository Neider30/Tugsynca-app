import { UserRole } from "@/src/domain/entities/UserProfile";

export interface UnifiedViewPolicy {
  hideCreateManeuver: boolean;
  hideShips: boolean;
  turnosReadOnly: boolean;
}

const nonAdminPolicy: UnifiedViewPolicy = {
  hideCreateManeuver: true,
  hideShips: true,
  turnosReadOnly: true,
};

const adminPolicy: UnifiedViewPolicy = {
  hideCreateManeuver: false,
  hideShips: false,
  turnosReadOnly: false,
};

export function getUnifiedViewPolicy(role: UserRole): UnifiedViewPolicy {
  return role === "admin" ? adminPolicy : nonAdminPolicy;
}

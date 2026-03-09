import { ManeuverStatus } from "@/src/domain/entities/Maneuver";
import { ManeuverRepository } from "@/src/domain/repositories/ManeuverRepository";

export async function updateManeuverStatusUseCase(
  maneuverRepository: ManeuverRepository,
  id: string,
  status: ManeuverStatus,
  timestampIso: string
): Promise<void> {
  await maneuverRepository.updateStatus(id, status, timestampIso);
}

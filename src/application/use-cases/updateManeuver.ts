import { Maneuver } from "@/src/domain/entities/Maneuver";
import { ManeuverRepository } from "@/src/domain/repositories/ManeuverRepository";

export async function updateManeuverUseCase(
  maneuverRepository: ManeuverRepository,
  id: string,
  patch: Partial<Maneuver>
): Promise<void> {
  await maneuverRepository.update(id, patch);
}

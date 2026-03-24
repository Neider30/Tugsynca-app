import { Maneuver } from "@/src/domain/entities/Maneuver";
import { ManeuverRepository } from "@/src/domain/repositories/ManeuverRepository";

export async function createManeuverUseCase(
  maneuverRepository: ManeuverRepository,
  payload: Omit<Maneuver, "id">
): Promise<string> {
  return maneuverRepository.create(payload);
}

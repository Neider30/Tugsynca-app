import { MaterialRequestRepository } from "@/src/domain/repositories/MaterialRequestRepository";
import { MaterialRequest } from "@/src/domain/entities/MaterialRequest";

export async function createMaterialRequestUseCase(
  materialRequestRepository: MaterialRequestRepository,
  payload: Omit<MaterialRequest, "id">
): Promise<string> {
  return materialRequestRepository.create(payload);
}

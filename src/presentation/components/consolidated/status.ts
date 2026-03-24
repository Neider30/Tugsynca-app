import { ConsolidatedStatus } from "@/src/domain/entities/ConsolidatedReport";

export function consolidatedStatusLabel(status?: ConsolidatedStatus): string {
  if (!status) {
    return "No enviado";
  }

  if (status === "pending") {
    return "Pendiente";
  }

  if (status === "approved") {
    return "Aprobado";
  }

  return "Rechazado";
}

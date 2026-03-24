import { Maneuver } from "@/src/domain/entities/Maneuver";
import { maneuverStatusLabel, maneuverTypeLabel } from "@/src/shared/constants";

export async function exportManeuversToExcel(maneuvers: Maneuver[]): Promise<void> {
  const XLSX = await import("xlsx");

  const rows = maneuvers.map((item) => ({
    Agencia: item.agency,
    Servicio: item.service,
    Motonave: item.vesselName,
    Maniobra: maneuverTypeLabel[item.type],
    Remolcador: item.tug,
    Capitan: item.captainName ?? "Sin asignar",
    Estado: maneuverStatusLabel[item.status],
    "Hora Programada": item.scheduledAt,
    "Hora Inicio": item.startedAt ?? "",
    "Hora Fin": item.finishedAt ?? "",
  }));

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Maniobras");
  XLSX.writeFile(book, `maniobras-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

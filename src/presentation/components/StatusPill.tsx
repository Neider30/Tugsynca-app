import { ManeuverStatus } from "@/src/domain/entities/Maneuver";
import { maneuverStatusLabel } from "@/src/shared/constants";

const statusClassMap: Record<ManeuverStatus, string> = {
  programada: "bg-blue-100 text-blue-800",
  en_curso: "bg-yellow-100 text-yellow-800",
  completada: "bg-green-100 text-green-800",
};

const statusIconMap: Record<ManeuverStatus, string> = {
  programada: "🔵",
  en_curso: "🟠",
  completada: "🟢",
};

export function StatusPill({ status, onClick }: { status: ManeuverStatus; onClick?: () => void }) {
  const clickable = Boolean(onClick);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClassMap[status]} ${
        clickable ? "cursor-pointer hover:opacity-85" : "cursor-default"
      }`}
    >
      {statusIconMap[status]} {maneuverStatusLabel[status].toUpperCase()}
    </button>
  );
}

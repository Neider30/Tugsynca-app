import { TugName } from "@/src/domain/entities/UserProfile";

export const tugColorMap: Record<TugName, string> = {
  "GPC TESORO": "#C97B9E",
  "GPC BARU": "#D4AF68",
  "GPC ROSARIO": "#8B9DC3",
  "DON ANIBAL": "#6BB58E",
};

export const tugList: TugName[] = ["GPC BARU", "GPC ROSARIO", "GPC TESORO", "DON ANIBAL"];

export const tugHeaderSelectClass =
  "w-full rounded-lg border-2 border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 md:min-w-[220px]";

export const tugInputSelectClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800";

export function normalizeTugName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function getTugOptions(
  maneuverTugs: string[] = [],
  config?: {
    includeAllOption?: boolean;
    includePlaceholderOption?: boolean;
    placeholderLabel?: string;
  }
): Array<{ value: string; label: string }> {
  const includeAllOption = config?.includeAllOption ?? false;
  const includePlaceholderOption = config?.includePlaceholderOption ?? false;
  const placeholderLabel = config?.placeholderLabel ?? "Seleccionar remolcador";

  const normalizedToOriginal = new Map<string, string>();

  tugList.forEach((name) => {
    normalizedToOriginal.set(normalizeTugName(name), name);
  });

  maneuverTugs.forEach((name) => {
    const normalized = normalizeTugName(name);
    if (normalized && !normalizedToOriginal.has(normalized)) {
      normalizedToOriginal.set(normalized, name.trim());
    }
  });

  return [
    ...(includeAllOption ? [{ value: "all", label: "Todos" }] : []),
    ...(includePlaceholderOption ? [{ value: "", label: placeholderLabel }] : []),
    ...Array.from(normalizedToOriginal.values()).map((name) => ({ value: name, label: name })),
  ];
}

export const maneuverTypeLabel = {
  atraque: "Atraque",
  desatraque: "Desatraque",
  movimiento_barcaza: "Movimiento de barcaza",
} as const;

export const maneuverStatusLabel = {
  programada: "Programada",
  en_curso: "En curso",
  completada: "Completada",
} as const;

import { format } from "date-fns";
import { es } from "date-fns/locale";

export function formatEs(
  date: Date | number,
  formatStr: string
): string {
  return format(date, formatStr, { locale: es });
}

export function formatDateKeyEs(dateKey: string): string {
  const [yearRaw, monthRaw, dayRaw] = dateKey.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return dateKey;
  }

  return formatEs(new Date(year, month - 1, day), "dd/MM/yyyy");
}

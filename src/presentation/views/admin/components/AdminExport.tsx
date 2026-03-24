import { Download } from "lucide-react";

interface AdminExportProps {
  onExport: () => void;
  className?: string;
  label?: string;
}

export function AdminExport({ onExport, className, label = "Exportar Excel" }: AdminExportProps) {
  return (
    <button
      onClick={onExport}
      className={
        className ??
        "inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
      }
    >
      <Download className="h-4 w-4" />
      {label}
    </button>
  );
}

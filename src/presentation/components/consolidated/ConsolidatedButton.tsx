import { ClipboardList } from "lucide-react";

interface ConsolidatedButtonProps {
  onClick: () => void;
  className?: string;
  label?: string;
}

export function ConsolidatedButton({
  onClick,
  className,
  label = "Consolidado",
}: ConsolidatedButtonProps) {
  return (
    <button
      onClick={onClick}
      className={
        className ??
        "inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
      }
    >
      <ClipboardList className="h-4 w-4" />
      {label}
    </button>
  );
}

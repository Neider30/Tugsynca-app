import type { ReactNode } from "react";
import { Undo2 } from "lucide-react";

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onClose?: () => void;
  icon?: ReactNode;
  positionClassName?: string;
}

export function UndoToast({
  message,
  onUndo,
  onClose,
  icon,
  positionClassName,
}: UndoToastProps) {
  return (
    <section
      className={
        positionClassName ??
        "fixed bottom-4 left-1/2 z-50 w-[min(94vw,560px)] -translate-x-1/2 rounded-xl border border-slate-200 bg-slate-900/95 px-3 py-3 shadow-2xl backdrop-blur sm:bottom-6 sm:px-4"
      }
    >
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {icon ?? null}
        <p className="text-sm font-semibold text-white">{message}</p>
        <button
          onClick={onUndo}
          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
        >
          <Undo2 className="h-3.5 w-3.5" />
          DESHACER
        </button>
        {onClose ? (
          <button
            onClick={onClose}
            className="rounded-md border border-white/40 px-2 py-0.5 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            Cerrar
          </button>
        ) : null}
      </div>
    </section>
  );
}

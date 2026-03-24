import { CalendarDays, CheckCircle2, Info, Loader2, Settings, X } from "lucide-react";
import { addDays, format } from "date-fns";
import { ShiftSettings, SHIFT_ZONES, ShiftZone, RotationSnapshot } from "@/src/shared/rotation";
import { TugName } from "@/src/domain/entities/UserProfile";
import { tugColorMap } from "@/src/shared/constants";
import { formatDateKeyEs, formatEs } from "@/src/shared/date";
import { PickerInput } from "../forms/PickerInput";
import { FriendlySelect } from "../forms/FriendlySelect";

type ShiftSaveState = "idle" | "saving" | "success";

const shiftTugOrder: TugName[] = ["GPC BARU", "GPC ROSARIO", "GPC TESORO"];

const shiftTugLabel: Record<TugName, string> = {
  "GPC BARU": "GPC BARU",
  "GPC ROSARIO": "GPC ROSARIO",
  "GPC TESORO": "GPC TESORO",
  "DON ANIBAL": "DON ANIBAL",
};

interface TurnosModalProps {
  isOpen: boolean;
  canEdit: boolean;
  shiftSettings: ShiftSettings;
  currentTurnStartDate: Date;
  currentSnapshot: RotationSnapshot;
  upcomingTurnSnapshots: Array<{ turnNumber: number; snapshot: RotationSnapshot }>;
  shiftEditMode: boolean;
  shiftDirty: boolean;
  shiftSaveState: ShiftSaveState;
  onChangeStartDate: (value: string) => void;
  onToggleEdit: () => void;
  onChangeAssignment: (tug: TugName, zone: ShiftZone) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onClose: () => void;
}

export function TurnosModal({
  isOpen,
  canEdit,
  shiftSettings,
  currentTurnStartDate,
  currentSnapshot,
  upcomingTurnSnapshots,
  shiftEditMode,
  shiftDirty,
  shiftSaveState,
  onChangeStartDate,
  onToggleEdit,
  onChangeAssignment,
  onSave,
  onCancelEdit,
  onClose,
}: TurnosModalProps) {
  if (!isOpen) {
    return null;
  }

  const visibleUpcomingTurns = upcomingTurnSnapshots;

  return (
    <section className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 md:p-5">
      <article className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm shadow-2xl md:p-6">
        <header className="mb-4 flex items-center justify-between border-b border-blue-300 pb-3">
          <h3 className="text-xl font-bold text-blue-700">Sistema de Turnos Rotativos</h3>
          <button onClick={onClose} className="rounded-md p-1 text-blue-600 transition hover:bg-blue-100">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4">
          {canEdit ? (
            <>
              <section className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-blue-800">
                  <Info className="h-4 w-4" />
                  Informacion del Sistema
                </p>
                <ul className="mt-2 space-y-1 text-xs text-blue-700">
                  <li>• Los turnos rotan cada 3 dias a las 08:00.</li>
                  <li>• Orden de rotacion: SPRC - CTC - BARCAZA - SPRC...</li>
                  <li>• Remolcadores en rotacion: GPC BARU, GPC TESORO, GPC ROSARIO.</li>
                </ul>
              </section>

              <section className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800">
                  <CalendarDays className="h-4 w-4" />
                  Fecha de Inicio de los Turnos Actuales
                </h4>
                <input
                  type="text"
                  readOnly
                  value={formatEs(currentTurnStartDate, "dd/MM/yyyy")}
                  className="mt-2 w-full rounded-lg border border-blue-300 bg-blue-100 px-3 py-2 text-sm font-semibold text-blue-800"
                />
                <p className="mt-2 text-xs text-blue-700">
                  Esta fecha se actualiza automaticamente cada vez que inicia una nueva rotacion (cada 3 dias).
                </p>
                <h5 className="mt-3 text-xs font-semibold uppercase tracking-wide text-blue-800">Fecha base de rotacion</h5>
                <PickerInput
                  type="date"
                  value={shiftSettings.startDate}
                  onChange={onChangeStartDate}
                  wrapperClassName="mt-2"
                  className="rounded-lg border-blue-300 py-2"
                  buttonClassName="text-blue-700 hover:bg-blue-100"
                />
                <p className="mt-2 text-xs text-blue-700">
                  Ajusta esta fecha solo si necesitas reiniciar o corregir el ciclo 3-3-3.
                </p>
              </section>
            </>
          ) : null}

          <section>
            <h4 className="mb-2 inline-flex items-center gap-2 text-lg font-semibold text-gray-800">
              <CalendarDays className="h-5 w-5 text-emerald-600" />
              Turnos Actuales
            </h4>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {shiftTugOrder.map((tug) => (
                <article
                  key={`current-card-${tug}`}
                  className="rounded-lg p-3 text-white shadow-md"
                  style={{ backgroundColor: tugColorMap[tug] }}
                >
                  <p className="text-xs font-semibold opacity-90">{shiftTugLabel[tug]}</p>
                  <p className="mt-1 text-2xl font-bold leading-none">{currentSnapshot.byTug[tug]}</p>
                </article>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-600">
              Proximo cambio: {formatEs(addDays(currentTurnStartDate, 3), "EEEE, d 'de' MMMM, yyyy")} - 08:00
            </p>
          </section>

          <section className="rounded-lg border border-blue-300 bg-blue-50 p-3">
            <h4 className="mb-2 inline-flex items-center gap-2 text-lg font-semibold text-gray-800">
              <CalendarDays className="h-5 w-5 text-blue-600" />
              Proximos Turnos
            </h4>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {visibleUpcomingTurns.map((entry) => (
                <article key={`cal-${entry.snapshot.dateKey}`} className="rounded-lg border border-gray-200 bg-white p-2">
                  <div className="mb-2">
                    <p className="text-xs font-semibold text-blue-700">
                      {formatEs(entry.snapshot.date, "EEEE, d 'de' MMMM 'de' yyyy")} - 08:00
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {shiftTugOrder.map((tug) => (
                      <article
                        key={`calendar-card-${entry.snapshot.dateKey}-${tug}`}
                        className="rounded-md p-2 text-center text-white"
                        style={{ backgroundColor: tugColorMap[tug] }}
                      >
                        <p className="text-[10px] font-semibold">{shiftTugLabel[tug]}</p>
                        <p className="text-xs font-bold">{entry.snapshot.byTug[tug]}</p>
                      </article>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {canEdit ? (
            <section className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="inline-flex items-center gap-2 text-lg font-semibold text-gray-800">
                <Settings className="h-5 w-5 text-gray-500" />
                Configuracion de Turnos Actuales
              </h4>
                <button
                  onClick={onToggleEdit}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
                >
                  {shiftEditMode ? "Ocultar Edicion" : "Editar Turnos Actuales"}
                </button>
            </div>

            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <p className="mb-2 text-xs font-semibold text-gray-600">Turnos vigentes actualmente:</p>
              <div className="space-y-2">
                {shiftTugOrder.map((tug) => (
                  <div
                    key={`settings-${tug}`}
                    className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-md border border-gray-100 bg-gray-50 px-2 py-1.5"
                  >
                    <div className="inline-flex items-center gap-2 text-xs text-gray-700">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tugColorMap[tug] }} />
                      {shiftTugLabel[tug]}
                    </div>
                    {canEdit && shiftEditMode ? (
                      <FriendlySelect
                        value={shiftSettings.assignments[tug]}
                        onChange={(value) => onChangeAssignment(tug, value as ShiftZone)}
                        options={SHIFT_ZONES.map((zone) => ({ value: zone, label: zone }))}
                        className="rounded border border-gray-300 bg-white px-2 py-1 text-xs font-semibold text-gray-700"
                      />
                    ) : (
                      <span className="rounded bg-gray-100 px-2 py-1 text-[11px] font-bold text-gray-700">
                        {shiftSettings.assignments[tug]}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-3 text-[10px] text-gray-500">Fecha de inicio: {formatDateKeyEs(shiftSettings.startDate)} a las 08:00</p>
            </div>
          </section>
          ) : null}

          {canEdit && shiftEditMode ? (
            <div className="flex flex-col gap-2 md:flex-row">
              <button
                data-enter-submit="true"
                onClick={onSave}
                disabled={!shiftDirty || shiftSaveState === "saving"}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-base font-semibold text-white transition duration-200 hover:scale-105 hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {shiftSaveState === "saving" ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    GUARDANDO...
                  </>
                ) : shiftSaveState === "success" ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    CAMBIOS GUARDADOS
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    GUARDAR CAMBIOS
                  </>
                )}
              </button>
              <button
                onClick={onCancelEdit}
                className="flex-1 rounded-xl bg-gray-300 px-6 py-3 text-base font-semibold text-gray-700 transition duration-200 hover:scale-105 hover:bg-gray-400"
              >
                Cancelar
              </button>
            </div>
          ) : null}

          <button
            onClick={onClose}
            className="w-full rounded-xl bg-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-300"
          >
            Cerrar
          </button>
        </div>
      </article>
    </section>
  );
}

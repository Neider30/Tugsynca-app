"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2, X } from "lucide-react";
import { Ship, ShipType } from "@/src/domain/entities/Ship";
import { FriendlySelect } from "../forms/FriendlySelect";

interface NavesModalProps {
  isOpen: boolean;
  shipName: string;
  shipAgency: string;
  shipType: ShipType;
  shipLength: string;
  shipTugCount: number;
  shipError: string;
  savingShip: boolean;
  ships: Ship[];
  onClose: () => void;
  onShipNameChange: (value: string) => void;
  onShipAgencyChange: (value: string) => void;
  onShipTypeChange: (value: ShipType) => void;
  onShipLengthChange: (value: string) => void;
  onShipTugCountChange: (value: number) => void;
  onAddShip: () => void;
  onRemoveShip: (id: string) => void;
}

export function NavesModal({
  isOpen,
  shipName,
  shipAgency,
  shipType,
  shipLength,
  shipTugCount,
  shipError,
  savingShip,
  ships,
  onClose,
  onShipNameChange,
  onShipAgencyChange,
  onShipTypeChange,
  onShipLengthChange,
  onShipTugCountChange,
  onAddShip,
  onRemoveShip,
}: NavesModalProps) {
  const [showRegisteredShips, setShowRegisteredShips] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShowRegisteredShips(false);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <section className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-1 md:p-4">
      <article className="max-h-[96vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm shadow-2xl md:p-5">
        <header className="mb-4 flex items-center justify-between border-b border-blue-200 pb-3">
          <h3 className="text-lg font-bold tracking-tight text-blue-700">NAVES</h3>
          <button onClick={onClose} className="p-1 text-blue-500 transition hover:text-blue-700">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5">
          <section className="rounded-xl border border-blue-200 bg-blue-50 p-3 md:p-4">
            <p className="mb-3 text-lg font-bold text-blue-700">+ Agregar Nueva Nave</p>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <label className="block md:col-span-4">
                <span className="mb-1 block text-sm font-semibold text-blue-700">Nombre de la Nave *</span>
                <input
                  value={shipName}
                  onChange={(event) => onShipNameChange(event.target.value)}
                  placeholder="ej: CMA CGM ALIAGA"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-base"
                />
              </label>

              <label className="block md:col-span-4">
                <span className="mb-1 block text-sm font-semibold text-blue-700">Agencia *</span>
                <input
                  value={shipAgency}
                  onChange={(event) => onShipAgencyChange(event.target.value)}
                  placeholder="ej: CMA"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-base"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-semibold text-blue-700">Tipo *</span>
                <FriendlySelect
                  value={shipType}
                  onChange={(value) => onShipTypeChange(value as ShipType)}
                  options={[
                    { value: "Buque", label: "Buque" },
                    { value: "Crucero", label: "Crucero" },
                  ]}
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-base"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-semibold text-blue-700">Eslora (m) *</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shipLength}
                  onChange={(event) => onShipLengthChange(event.target.value)}
                  placeholder="ej: 246.83"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-base"
                />
              </label>
            </div>

            <label className="mt-3 block">
              <span className="mb-1 block text-sm font-semibold text-blue-700">Remolcadores Requeridos *</span>
              <FriendlySelect
                value={String(shipTugCount)}
                onChange={(value) => onShipTugCountChange(Number(value))}
                options={[
                  { value: "1", label: "1 Remolcador" },
                  { value: "2", label: "2 Remolcadores" },
                  { value: "3", label: "3 Remolcadores" },
                ]}
                className="w-full rounded-xl border border-blue-300 bg-blue-50 px-3 py-2.5 text-base font-semibold text-blue-700"
              />
            </label>

            <p className="mt-2 text-xs text-slate-500">El numero se calcula automaticamente, pero puedes editarlo si es necesario.</p>

            {shipError ? (
              <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{shipError}</p>
            ) : null}

            <button
              data-enter-submit="true"
              onClick={onAddShip}
              disabled={savingShip}
              className="mt-3 w-full rounded-xl border border-blue-300 bg-blue-600 px-3 py-2.5 text-base font-semibold text-white shadow-[0_8px_16px_rgba(37,99,235,0.22)] transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingShip ? "Guardando..." : "Agregar Nave"}
            </button>
          </section>

          <section className="space-y-3">
            <button
              type="button"
              onClick={() => setShowRegisteredShips((prev) => !prev)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              {showRegisteredShips ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {showRegisteredShips
                ? `Ocultar Naves Registradas (${ships.length})`
                : `Ver Naves Registradas (${ships.length})`}
            </button>

            {showRegisteredShips ? (
              <div className="max-h-[360px] space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {ships.map((item) => (
                  <article key={item.id} className="flex items-start justify-between rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{item.name}</p>
                      <p className="text-xs text-slate-600">
                        Agencia: <span className="font-semibold">{item.agency || "-"}</span>
                      </p>
                      <p className="text-xs text-slate-600">
                        Eslora: <span className="font-semibold">{item.lengthMeters}m</span> • Remolcadores: <span className="font-semibold">{item.tugCount}</span>
                      </p>
                      <span
                        className={`mt-1 inline-block rounded px-2 py-0.5 text-sm font-semibold uppercase ${
                          item.type === "Crucero" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {item.type}
                      </span>
                    </div>
                    <button
                      onClick={() => onRemoveShip(item.id)}
                      className="p-1 text-rose-500 transition hover:text-rose-700"
                      title="Eliminar nave"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </article>
                ))}

                {!ships.length ? (
                  <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">Aun no hay naves registradas.</p>
                ) : null}
              </div>
            ) : null}
          </section>

          <div>
            <button
              onClick={onClose}
              className="w-full rounded-xl border border-slate-300 bg-slate-200 px-4 py-2.5 text-base font-semibold text-slate-700 transition hover:bg-slate-300"
            >
              Cerrar
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}

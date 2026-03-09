"use client";

import { useEffect, useState } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";
import { maneuverTypeLabel } from "@/src/shared/constants";
import { ManeuverCalendar } from "../components/ManeuverCalendar";
import { StatusPill } from "../components/StatusPill";

const maneuverRepository = new FirestoreManeuverRepository();

export function OfficeView() {
  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);

  useEffect(() => {
    return maneuverRepository.subscribeAll(setManeuvers);
  }, []);

  return (
    <div className="space-y-5">
      <ManeuverCalendar items={maneuvers} />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Estado en tiempo real</h2>

        <div className="space-y-2">
          {maneuvers.map((item) => (
            <article key={item.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.vesselName}</p>
                <p className="text-xs text-slate-500">
                  {item.agency} | {maneuverTypeLabel[item.type]} | {item.tug}
                </p>
              </div>
              <StatusPill status={item.status} />
            </article>
          ))}
          {!maneuvers.length ? <p className="text-sm text-slate-500">No hay maniobras disponibles.</p> : null}
        </div>
      </section>
    </div>
  );
}

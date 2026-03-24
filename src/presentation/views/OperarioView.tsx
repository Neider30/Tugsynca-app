"use client";

import { useEffect, useState } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { StatusPill } from "../components/StatusPill";
import { AppHeader } from "../components/AppHeader";
import { MaterialRequestsSection } from "./admin/components/MaterialRequestsSection";

const maneuverRepository = new FirestoreManeuverRepository();

export function OperarioView({ currentUser }: { currentUser: UserProfile }) {
  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);

  useEffect(() => {
    return maneuverRepository.subscribeAll(setManeuvers);
    }, []);

    return (
      <div onKeyDownCapture={handleEnterToNextField} className="space-y-5">
      <AppHeader
        user={currentUser}
        title="Panel Operario"
        subtitle={currentUser.fullName}
        showProfileMenu={false}
        actions={
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            {currentUser.email}
          </p>
        }
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Maniobras programadas</h2>
        <div className="space-y-2">
          {maneuvers.map((item) => (
            <article key={item.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.vesselName}</p>
                <p className="text-xs text-slate-500">{item.tug} | {item.agency}</p>
              </div>
              <StatusPill status={item.status} />
            </article>
          ))}
          {!maneuvers.length ? <p className="text-sm text-slate-500">No hay maniobras para visualizar.</p> : null}
        </div>
      </section>

        <MaterialRequestsSection currentUser={currentUser} showTitle={true} />
    </div>
  );
}

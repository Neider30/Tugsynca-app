"use client";

import { useEffect, useState } from "react";
import { PackagePlus } from "lucide-react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { MaterialRequest } from "@/src/domain/entities/MaterialRequest";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { createMaterialRequestUseCase } from "@/src/application/use-cases/createMaterialRequest";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";
import { FirestoreMaterialRequestRepository } from "@/src/infrastructure/repositories/FirestoreMaterialRequestRepository";
import { notifyAdmin } from "@/src/infrastructure/services/NotificationService";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { StatusPill } from "../components/StatusPill";
import { FriendlySelect } from "../components/forms/FriendlySelect";
import { AppHeader } from "../components/AppHeader";

const maneuverRepository = new FirestoreManeuverRepository();
const materialRepository = new FirestoreMaterialRequestRepository();

export function OperarioView({ currentUser }: { currentUser: UserProfile }) {
  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [urgency, setUrgency] = useState<"baja" | "media" | "alta">("media");

  useEffect(() => {
    const unsubManeuvers = maneuverRepository.subscribeAll(setManeuvers);
    const unsubRequests = materialRepository.subscribeByRequester(currentUser.uid, setRequests);

    return () => {
      unsubManeuvers();
      unsubRequests();
    };
  }, [currentUser.uid]);

  async function submitRequest() {
    if (!title || !details) {
      return;
    }

    await createMaterialRequestUseCase(materialRepository, {
      requesterUid: currentUser.uid,
      requesterName: currentUser.fullName,
      tug: currentUser.tug ?? "SIN TUG",
      title,
      details,
      urgency,
      createdAt: new Date().toISOString(),
    });

    await notifyAdmin(`Nuevo pedido de materiales: ${title}`);
    setTitle("");
    setDetails("");
    setUrgency("media");
  }

  return (
    <div onKeyDownCapture={handleEnterToNextField} className="space-y-5">
      <AppHeader
        user={currentUser}
        title="Panel Operario"
        subtitle={currentUser.fullName}
        showProfileMenu={false}
        showOperationBadge={false}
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

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        <h2 className="text-lg font-bold text-slate-900">Pedido de materiales / repuestos</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titulo" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Detalle" className="rounded-xl border border-slate-200 px-3 py-2 text-sm md:col-span-2" />
          <FriendlySelect
            value={urgency}
            onChange={(value) => setUrgency(value as "baja" | "media" | "alta")}
            options={[
              { value: "baja", label: "Baja" },
              { value: "media", label: "Media" },
              { value: "alta", label: "Alta" },
            ]}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <button
          data-enter-submit="true"
          onClick={() => void submitRequest()}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-500"
        >
          <PackagePlus className="h-4 w-4" />
          Enviar pedido
        </button>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Historial de pedidos</h2>
        <div className="space-y-2">
          {requests.map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500">{item.details}</p>
            </article>
          ))}
          {!requests.length ? <p className="text-sm text-slate-500">Aun no hay pedidos registrados.</p> : null}
        </div>
      </section>
    </div>
  );
}

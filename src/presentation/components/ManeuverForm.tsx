"use client";

import { useMemo, useState } from "react";
import { PlusCircle } from "lucide-react";
import { formatISO } from "date-fns";
import { Maneuver, ManeuverType } from "@/src/domain/entities/Maneuver";
import { TugName, UserProfile } from "@/src/domain/entities/UserProfile";
import { getTugOptions, maneuverTypeLabel, tugInputSelectClass } from "@/src/shared/constants";
import { PickerInput } from "./forms/PickerInput";
import { FriendlySelect } from "./forms/FriendlySelect";

interface ManeuverFormProps {
  currentUser: UserProfile;
  captains: UserProfile[];
  onCreate: (item: Omit<Maneuver, "id">) => Promise<void>;
}

export function ManeuverForm({ currentUser, captains, onCreate }: ManeuverFormProps) {
  const [agency, setAgency] = useState("");
  const [service, setService] = useState("");
  const [vesselName, setVesselName] = useState("");
  const [type, setType] = useState<ManeuverType>("atraque");
  const [tug, setTug] = useState<TugName>("GPC BARU");
  const [captainUid, setCaptainUid] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [saving, setSaving] = useState(false);

  const captainName = useMemo(
    () => captains.find((item) => item.uid === captainUid)?.fullName,
    [captainUid, captains]
  );

  async function submit() {
    if (!agency || !service || !vesselName || !scheduledAt) {
      return;
    }

    setSaving(true);
    const nowIso = formatISO(new Date());

    await onCreate({
      agency,
      service,
      vesselName,
      type,
      tug,
      captainUid: captainUid || undefined,
      captainName,
      scheduledAt: new Date(scheduledAt).toISOString(),
      status: "programada",
      createdBy: currentUser.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
      startedAt: undefined,
      finishedAt: undefined,
    });

    setAgency("");
    setService("");
    setVesselName("");
    setCaptainUid("");
    setScheduledAt("");
    setSaving(false);
  }

  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-panel md:p-6">
      <h2 className="mb-4 text-lg font-bold text-slate-900">Crear nueva maniobra</h2>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <input value={agency} onChange={(e) => setAgency(e.target.value)} placeholder="Agencia" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input value={service} onChange={(e) => setService(e.target.value)} placeholder="Servicio" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input value={vesselName} onChange={(e) => setVesselName(e.target.value)} placeholder="Motonave" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />

        <FriendlySelect
          value={type}
          onChange={(value) => setType(value as ManeuverType)}
          options={Object.entries(maneuverTypeLabel).map(([value, label]) => ({ value, label }))}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />

        <FriendlySelect
          value={tug}
          onChange={(value) => setTug(value as TugName)}
          options={getTugOptions([])}
          className={`${tugInputSelectClass} py-2`}
        />

        <FriendlySelect
          value={captainUid}
          onChange={setCaptainUid}
          options={[
            { value: "", label: "Sin capitan" },
            ...captains.map((item) => ({ value: item.uid, label: item.fullName })),
          ]}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />

        <PickerInput
          type="datetime-local"
          value={scheduledAt}
          onChange={setScheduledAt}
          className="border-slate-200 py-2"
          buttonClassName="text-slate-600 hover:bg-slate-100"
        />

        <button
          onClick={() => void submit()}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
        >
          <PlusCircle className="h-4 w-4" />
          {saving ? "Guardando..." : "Agregar"}
        </button>
      </div>
    </section>
  );
}

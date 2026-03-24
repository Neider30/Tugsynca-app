"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Anchor,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Menu,
  Play,
  Square,
  X,
} from "lucide-react";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInMinutes,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { View } from "react-big-calendar";
import { doc, onSnapshot } from "firebase/firestore";
import {
  ConsolidatedMaterialItem,
  ConsolidatedReport,
  ConsolidatedStatus,
} from "@/src/domain/entities/ConsolidatedReport";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { TugName, UserProfile } from "@/src/domain/entities/UserProfile";
import { FirestoreConsolidatedReportRepository } from "@/src/infrastructure/repositories/FirestoreConsolidatedReportRepository";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";
import { db } from "@/src/infrastructure/firebase";
import {
  DEFAULT_SHIFT_SETTINGS,
  getZoneForTug,
  ShiftSettings,
  ShiftZone,
} from "@/src/shared/rotation";
import { maneuverTypeLabel, tugColorMap } from "@/src/shared/constants";
import { formatDateKeyEs, formatEs } from "@/src/shared/date";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { AutocompleteInput } from "../components/forms/AutocompleteInput";
import { ConsolidatedButton } from "@/src/presentation/components/consolidated/ConsolidatedButton";
import { consolidatedStatusLabel } from "@/src/presentation/components/consolidated/status";
import { UndoToast } from "@/src/presentation/components/feedback/UndoToast";
import { PickerInput } from "../components/forms/PickerInput";
import { ManeuverCalendar } from "../components/ManeuverCalendar";
import { StatusPill } from "../components/StatusPill";
import { AppHeader } from "../components/AppHeader";

const maneuverRepository = new FirestoreManeuverRepository();
const consolidatedRepository = new FirestoreConsolidatedReportRepository();

type CaptainViewMode = "day" | "week" | "month" | "general";

const CAPTAIN_VIEW_MODE_OPTIONS_DESKTOP: Array<[CaptainViewMode, string]> = [
  ["day", "Dia"],
  ["week", "Semana"],
  ["month", "Mes"],
  ["general", "General"],
];

const CAPTAIN_VIEW_MODE_OPTIONS_MOBILE: Array<[CaptainViewMode, string]> = [
  ["general", "General"],
  ["day", "Dia"],
  ["week", "Semana"],
  ["month", "Mes"],
];

const materialSuggestions = [
  "Cuerda 20m",
  "Aceite 5l",
  "Repuesto manguera",
  "Guante de seguridad",
  "Grasa marina",
];
const zoneLabelMap = {
  SPRC: "SPRC (Centro de Recepcion)",
  CTC: "CTC (Centro de Transferencia)",
  BARCAZA: "Zona Barcaza",
} as const satisfies Record<ShiftZone, string>;

export function CaptainView({ currentUser }: { currentUser: UserProfile }) {
  function getModeButtonClass(active: boolean): string {
    return `rounded-lg px-3 py-2 text-sm font-semibold transition ${
      active ? "bg-white text-blue-600 shadow-md" : "bg-gray-100 text-gray-600"
    }`;
  }

  const [viewMode, setViewMode] = useState<CaptainViewMode>("day");
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [showCompletedOnly, setShowCompletedOnly] = useState(false);

  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<Maneuver | null>(null);
  const [startingManeuver, setStartingManeuver] = useState<Maneuver | null>(null);
  const [pilotName, setPilotName] = useState("");

  const [showConsolidated, setShowConsolidated] = useState(false);
  const [consolidatedReports, setConsolidatedReports] = useState<ConsolidatedReport[]>([]);
  const [submittingConsolidated, setSubmittingConsolidated] = useState(false);
  const [selectedConsolidatedMonth, setSelectedConsolidatedMonth] = useState(
    format(new Date(), "yyyy-MM")
  );
  const [materialInput, setMaterialInput] = useState("");
  const [materialDrafts, setMaterialDrafts] = useState<string[]>([]);
  const [removedMaterialDraft, setRemovedMaterialDraft] = useState<{
    name: string;
    previousDrafts: string[];
    expiresAt: number;
  } | null>(null);
  const [shiftSettings, setShiftSettings] = useState<ShiftSettings>(DEFAULT_SHIFT_SETTINGS);

  const myTug: TugName = (currentUser.tug as TugName) || "GPC TESORO";

  useEffect(() => {
    return maneuverRepository.subscribeByCaptain(currentUser.uid, setManeuvers);
  }, [currentUser.uid]);

  useEffect(() => {
    return consolidatedRepository.subscribeByCaptain(currentUser.uid, setConsolidatedReports);
  }, [currentUser.uid]);

  useEffect(() => {
    return onSnapshot(doc(db, "settings", "shifts"), (snapshot) => {
      if (!snapshot.exists()) {
        setShiftSettings(DEFAULT_SHIFT_SETTINGS);
        return;
      }

      setShiftSettings(snapshot.data() as ShiftSettings);
    });
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsMobileViewport(media.matches);

    syncViewport();
    media.addEventListener("change", syncViewport);
    return () => media.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (isMobileViewport) {
      setViewMode("general");
    }
  }, [isMobileViewport]);

  useEffect(() => {
    setShowMobileMenu(false);
  }, [viewMode]);

  const filteredByView = useMemo(() => {
    if (viewMode === "general") {
      return maneuvers;
    }

    if (viewMode === "day") {
      return maneuvers.filter((item) => isSameDay(new Date(item.scheduledAt), calendarDate));
    }

    if (viewMode === "week") {
      const start = startOfWeek(calendarDate, { weekStartsOn: 1 });
      const end = addDays(start, 6);
      return maneuvers.filter((item) =>
        isWithinInterval(new Date(item.scheduledAt), { start, end })
      );
    }

    const month = startOfMonth(calendarDate);
    return maneuvers.filter((item) => {
      const date = new Date(item.scheduledAt);
      return date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear();
    });
  }, [maneuvers, calendarDate, viewMode]);

  const visibleItems = useMemo(() => {
    return filteredByView.filter((item) =>
      showCompletedOnly ? item.status === "completada" : item.status !== "completada"
    );
  }, [filteredByView, showCompletedOnly]);

  const groupedByDay = useMemo(() => {
    return visibleItems.reduce<Record<string, Maneuver[]>>((acc, item) => {
      const key = format(new Date(item.scheduledAt), "yyyy-MM-dd");
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(item);
      return acc;
    }, {});
  }, [visibleItems]);

  const stats = useMemo(() => {
    return {
      programadas: maneuvers.filter((item) => item.status === "programada").length,
      enCurso: maneuvers.filter((item) => item.status === "en_curso").length,
      completadas: maneuvers.filter((item) => item.status === "completada").length,
    };
  }, [maneuvers]);

  function calcZoneForDate(date: Date): ShiftZone {
    return getZoneForTug(shiftSettings, myTug, date);
  }

  const currentZone = calcZoneForDate(new Date());
  const nextZoneDate = addDays(new Date(), 3);
  const nextZone = calcZoneForDate(nextZoneDate);

  const finalizedForSelectedMonth = useMemo(() => {
    return maneuvers.filter((item) => {
      if (item.status !== "completada") {
        return false;
      }

      return format(new Date(item.scheduledAt), "yyyy-MM") === selectedConsolidatedMonth;
    });
  }, [maneuvers, selectedConsolidatedMonth]);

  const existingSelectedMonthConsolidated = useMemo(() => {
    return consolidatedReports.find((item) => item.month === selectedConsolidatedMonth) ?? null;
  }, [consolidatedReports, selectedConsolidatedMonth]);

  const consolidatedSummary = useMemo(() => {
    const totalHours = finalizedForSelectedMonth.reduce((acc, item) => {
      const start = item.actualStart ?? item.startedAt;
      const end = item.actualEnd ?? item.finishedAt;

      if (start && end) {
        const mins = Math.max(
          0,
          differenceInMinutes(new Date(end), new Date(start))
        );
        return acc + mins / 60;
      }

      if (item.estimatedEndAt) {
        const mins = Math.max(
          0,
          differenceInMinutes(new Date(item.estimatedEndAt), new Date(item.scheduledAt))
        );
        return acc + mins / 60;
      }

      return acc + 1;
    }, 0);

    return {
      totalManeuvers: finalizedForSelectedMonth.length,
      totalHours: Number(totalHours.toFixed(2)),
      ids: finalizedForSelectedMonth.map((item) => item.id),
    };
  }, [finalizedForSelectedMonth]);

  useEffect(() => {
    if (!showConsolidated) {
      return;
    }

    const existing = consolidatedReports.find((item) => item.month === selectedConsolidatedMonth);
    setMaterialDrafts(existing ? existing.materials.map((item) => item.name) : []);
  }, [showConsolidated, consolidatedReports, selectedConsolidatedMonth]);

  useEffect(() => {
    if (!removedMaterialDraft) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setRemovedMaterialDraft(null);
    }, Math.max(0, removedMaterialDraft.expiresAt - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [removedMaterialDraft]);

  const dateLabel =
    viewMode === "general"
      ? "Vista general"
      : formatEs(calendarDate, "EEEE, dd 'de' MMMM 'de' yyyy");

  const calendarView: View = viewMode === "general" ? "week" : viewMode;

  function moveDate(direction: "prev" | "next") {
    setCalendarDate((prev) => {
      if (viewMode === "day") {
        return direction === "prev" ? addDays(prev, -1) : addDays(prev, 1);
      }

      if (viewMode === "week") {
        return direction === "prev" ? addWeeks(prev, -1) : addWeeks(prev, 1);
      }

      return direction === "prev" ? addMonths(prev, -1) : addMonths(prev, 1);
    });
  }

  async function confirmStartManeuver() {
    if (!startingManeuver) {
      return;
    }

    const now = new Date().toISOString();

    await maneuverRepository.update(startingManeuver.id, {
      status: "en_curso",
      startedAt: now,
      actualStart: now,
      pilotName: pilotName || undefined,
    });

    setStartingManeuver(null);
    setPilotName("");
  }

  async function finishManeuver(item: Maneuver) {
    const actualEnd = new Date().toISOString();
    const actualStart = item.actualStart ?? item.startedAt;

    await maneuverRepository.update(item.id, {
      status: "completada",
      finishedAt: actualEnd,
      actualEnd,
      durationMinutes: actualStart
        ? Math.max(0, differenceInMinutes(new Date(actualEnd), new Date(actualStart)))
        : undefined,
    });
  }

  function addMaterialDraft() {
    const value = materialInput.trim();
    if (!value || materialDrafts.includes(value)) {
      setMaterialInput("");
      return;
    }

    setMaterialDrafts((prev) => [...prev, value]);
    setMaterialInput("");
  }

  function removeMaterialDraft(name: string) {
    setMaterialDrafts((prev) => {
      setRemovedMaterialDraft({ name, previousDrafts: prev, expiresAt: Date.now() + 5000 });
      return prev.filter((item) => item !== name);
    });
  }

  function undoRemoveMaterialDraft() {
    if (!removedMaterialDraft) {
      return;
    }

    setMaterialDrafts(removedMaterialDraft.previousDrafts);
    setRemovedMaterialDraft(null);
  }

  async function submitCurrentMonthConsolidated() {
    if (!consolidatedSummary.totalManeuvers) {
      return;
    }

    setSubmittingConsolidated(true);
    try {
      const materials: ConsolidatedMaterialItem[] = materialDrafts.map((name, index) => ({
        id: `${index}-${name}`,
        name,
        status: "pending",
      }));

      await consolidatedRepository.upsertMonthly({
        captainUid: currentUser.uid,
        captainName: currentUser.fullName,
        tug: myTug,
        month: selectedConsolidatedMonth,
        materials,
        maneuverIds: consolidatedSummary.ids,
        totalManeuvers: consolidatedSummary.totalManeuvers,
        totalHours: consolidatedSummary.totalHours,
        status: "pending",
        notes: "",
      });
    } finally {
      setSubmittingConsolidated(false);
    }
  }

  return (
    <div onKeyDownCapture={handleEnterToNextField} className="space-y-5 pb-24">
      <AppHeader
        user={currentUser}
        title="Mi Turno - Gestion de Maniobras"
        subtitle={`Capitan: ${currentUser.fullName}`}
        triggerIcon={<Anchor className="h-7 w-7" />}
        showProfileMenu={false}
        actions={
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            {currentUser.email}
          </p>
        }
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <button
            type="button"
            onClick={() => setShowMobileMenu((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-gradient-to-br from-slate-100 via-slate-300 to-slate-700 p-3 text-slate-900 lg:hidden"
            aria-label="Abrir menu movil"
            aria-expanded={showMobileMenu}
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="hidden rounded-xl bg-gray-100 p-1 lg:block">
            {CAPTAIN_VIEW_MODE_OPTIONS_DESKTOP.map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={getModeButtonClass(viewMode === mode)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              onClick={() => moveDate("prev")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="min-w-[220px] text-center text-sm font-semibold text-slate-700">{dateLabel}</p>
            <button
              onClick={() => moveDate("next")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => setCalendarDate(new Date())}
              className="rounded-lg bg-blue-100 px-3 py-1.5 text-sm font-semibold text-blue-600"
            >
              Hoy
            </button>
          </div>
        </div>

        {showMobileMenu ? (
          <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg shadow-slate-300/60 lg:hidden">
            <div className="rounded-xl bg-gray-100 p-1">
              {CAPTAIN_VIEW_MODE_OPTIONS_MOBILE.map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => {
                    setViewMode(mode);
                    setShowMobileMenu(false);
                  }}
                  className={getModeButtonClass(viewMode === mode)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => {
                  setShowCompletedOnly((prev) => !prev);
                  setShowMobileMenu(false);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" />
                {showCompletedOnly ? "Ver Pendientes" : "Ver Realizadas"}
              </button>
              <ConsolidatedButton
                onClick={() => {
                  setShowConsolidated(true);
                  setShowMobileMenu(false);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                  showConsolidated
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              />
            </div>

            {viewMode !== "general" ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => moveDate("prev")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </button>
                <p className="w-full text-center text-sm font-semibold text-slate-700">{dateLabel}</p>
                <button
                  onClick={() => moveDate("next")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700"
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setCalendarDate(new Date())}
                  className="rounded-lg bg-blue-100 px-3 py-1.5 text-sm font-semibold text-blue-600"
                >
                  Hoy
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <article className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-2xl font-bold text-blue-600">🔵 {stats.programadas}</p>
          <p className="text-sm font-semibold text-blue-700">Programadas</p>
        </article>
        <article className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4">
          <p className="text-2xl font-bold text-yellow-600">🟠 {stats.enCurso}</p>
          <p className="text-sm font-semibold text-yellow-700">En Curso</p>
        </article>
        <article className="rounded-2xl border border-green-200 bg-green-50 p-4">
          <p className="text-2xl font-bold text-green-600">🟢 {stats.completadas}</p>
          <p className="text-sm font-semibold text-green-700">Completadas</p>
        </article>
      </section>

      <section className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-panel lg:block">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCompletedOnly((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white"
          >
            <CheckCircle2 className="h-4 w-4" />
            {showCompletedOnly ? "Ver Pendientes" : "Ver Realizadas"}
          </button>
          <ConsolidatedButton
            onClick={() => setShowConsolidated(true)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
              showConsolidated
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-300 bg-white text-slate-700"
            }`}
          />
        </div>
      </section>

      <section
        className="rounded-2xl border p-4 shadow-panel"
        style={{ backgroundColor: tugColorMap[myTug], borderColor: `${tugColorMap[myTug]}AA` }}
      >
        <p className="text-lg font-bold text-slate-900">⚓ {myTug}</p>
        <p className="text-sm font-semibold text-slate-800">Turno actual: {zoneLabelMap[currentZone]}</p>
        <p className="text-xs text-slate-800">
          Proximo turno: {formatEs(nextZoneDate, "dd/MM/yyyy")} -&gt; {zoneLabelMap[nextZone]}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        {viewMode === "general" ? (
          <div className="space-y-4">
            {Object.entries(groupedByDay).map(([day, items]) => (
              <article key={day} className="rounded-xl border border-slate-200 p-3">
                <p className="mb-2 text-sm font-bold text-slate-700">{formatDateKeyEs(day)}</p>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 p-2 sm:rounded-xl sm:p-3"
                      style={{ borderLeft: `6px solid ${tugColorMap[item.tug]}` }}
                    >
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-2">
                            <div className="min-w-[46px] flex-shrink-0 text-right">
                              <p className="text-[12px] font-semibold leading-tight text-slate-700">{format(new Date(item.scheduledAt), "HH:mm")}</p>
                              <p className="text-[10px] leading-tight text-slate-500">
                                {item.actualEnd || item.finishedAt
                                  ? format(new Date(item.actualEnd ?? item.finishedAt ?? ""), "HH:mm")
                                  : "--:--"}
                              </p>
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold leading-tight text-slate-900">{item.vesselName}</p>
                              <p className="mt-0.5 text-[11px] leading-tight text-slate-500">
                                {item.type === "movimiento_barcaza" ? "BARCAZA" : "BUQUE"} | {maneuverTypeLabel[item.type]} | {item.terminal ?? "N/A"}
                              </p>
                              <p className="text-[11px] leading-tight text-slate-500">{item.agency} | {item.service}</p>
                              <p className="text-[11px] leading-tight text-slate-500">Piloto: {item.pilotName || "Sin registrar"}</p>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <StatusPill status={item.status} onClick={() => setSelectedDetail(item)} />
                          {item.status === "programada" ? (
                            <button
                              onClick={() => {
                                setStartingManeuver(item);
                                setPilotName(item.pilotName ?? "");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                            >
                              <Play className="h-3.5 w-3.5" />
                              INICIAR
                            </button>
                          ) : null}
                          {item.status === "en_curso" ? (
                            <button
                              onClick={() => void finishManeuver(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                            >
                              <Square className="h-3.5 w-3.5" />
                              FINALIZAR
                            </button>
                          ) : null}
                          <button
                            onClick={() => setSelectedDetail(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            DET
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
            {!visibleItems.length ? (
              <p className="text-sm text-slate-500">No hay maniobras para esta vista.</p>
            ) : null}
          </div>
        ) : (
          <ManeuverCalendar
            items={visibleItems}
            view={calendarView}
            date={calendarDate}
            onView={(nextView) => setViewMode(nextView as CaptainViewMode)}
            onNavigate={(date) => setCalendarDate(date)}
            onSelectEvent={(event) => setSelectedDetail(event.resource)}
            toolbar={false}
          />
        )}
      </section>

      {startingManeuver ? (
        <ModalShell title="Iniciar Maniobra" onClose={() => setStartingManeuver(null)}>
          <header
            className="mb-3 rounded-xl p-3 text-white"
            style={{ backgroundColor: tugColorMap[startingManeuver.tug] }}
          >
            <p className="text-lg font-bold">
              {startingManeuver.vesselName} - {maneuverTypeLabel[startingManeuver.type].toUpperCase()}
            </p>
          </header>

          <div className="space-y-2 text-sm">
            <p>Buque: {startingManeuver.vesselName}</p>
            <p>Tipo: {startingManeuver.type === "movimiento_barcaza" ? "BARCAZA" : "BUQUE"}</p>
            <p>Terminal: {startingManeuver.terminal ?? "N/A"}</p>
            <p>Hora programada: {format(new Date(startingManeuver.scheduledAt), "HH:mm")}</p>
            <p>Remolcador: {startingManeuver.tug}</p>
          </div>

          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Piloto practico (opcional)</span>
            <input
              value={pilotName}
              onChange={(event) => setPilotName(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => setStartingManeuver(null)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              data-enter-submit="true"
              onClick={() => void confirmStartManeuver()}
              className="rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white"
            >
              INICIAR MANIOBRA
            </button>
          </div>
        </ModalShell>
      ) : null}

      {selectedDetail ? (
        <ModalShell title="Detalles de Maniobra" onClose={() => setSelectedDetail(null)}>
          <div className="space-y-2 text-sm">
            <p className="text-base font-bold text-slate-900">{selectedDetail.vesselName}</p>
            <p>
              {format(new Date(selectedDetail.scheduledAt), "HH:mm")} - {selectedDetail.actualEnd || selectedDetail.finishedAt ? format(new Date(selectedDetail.actualEnd ?? selectedDetail.finishedAt ?? ""), "HH:mm") : "--:--"}
            </p>
            <p>Terminal: {selectedDetail.terminal ?? "N/A"}</p>
            <p>Piloto: {selectedDetail.pilotName ?? "Sin registro"}</p>
            <p>Agencia: {selectedDetail.agency}</p>
            <p>Servicio: {selectedDetail.service}</p>
            <StatusPill status={selectedDetail.status} />
          </div>
        </ModalShell>
      ) : null}

      {showConsolidated ? (
        <ModalShell title="Consolidado" onClose={() => setShowConsolidated(false)}>
          <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <article className="rounded-xl border border-blue-200 bg-white p-3">
              <label className="block text-sm font-semibold text-slate-700">
                Mes
                <PickerInput
                  inputAriaLabel="Mes de consolidado"
                  type="month"
                  value={selectedConsolidatedMonth}
                  onChange={setSelectedConsolidatedMonth}
                  wrapperClassName="mt-1"
                  className="rounded-lg border-blue-300 py-2"
                  buttonClassName="text-blue-700 hover:bg-blue-100"
                />
              </label>
              <p className="mt-2 text-sm text-slate-600">Maniobras completadas: {consolidatedSummary.totalManeuvers}</p>
              <p className="text-sm text-slate-600">Horas consolidadas: {consolidatedSummary.totalHours}</p>
              <p className="text-xs text-slate-500">
                Estado actual: {consolidatedStatusLabel(existingSelectedMonthConsolidated?.status)}
              </p>

              <div className="mt-3 space-y-2">
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Materiales
                  <div className="mt-1 flex gap-2">
                    <AutocompleteInput
                      listId="material-suggestions"
                      inputAriaLabel="Agregar material"
                      value={materialInput}
                      options={materialSuggestions}
                      onChange={setMaterialInput}
                      className="rounded-lg border-slate-300 px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={addMaterialDraft}
                      className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white"
                    >
                      Agregar
                    </button>
                  </div>
                </label>

                <div className="flex flex-wrap gap-2">
                  {materialDrafts.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => removeMaterialDraft(item)}
                      className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {item} x
                    </button>
                  ))}
                  {!materialDrafts.length ? <p className="text-xs text-slate-500">Sin materiales.</p> : null}
                </div>
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  data-enter-submit="true"
                  disabled={submittingConsolidated || !consolidatedSummary.totalManeuvers}
                  onClick={() => void submitCurrentMonthConsolidated()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {submittingConsolidated ? "Enviando..." : "Enviar a Aprobacion"}
                </button>
              </div>
            </article>

            <section className="space-y-2">
              <p className="text-sm font-semibold text-slate-700">Historial de consolidados</p>
              {consolidatedReports.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <p className="font-semibold text-slate-800">
                    {item.month} - {item.captainName}
                  </p>
                  <p className="text-slate-600">
                    {item.totalManeuvers} maniobras | {item.totalHours} horas
                  </p>
                  <p className="text-xs text-slate-500">
                    Materiales: {item.materials.map((material) => material.name).join(", ") || "Sin materiales"}
                  </p>
                  <p className="text-xs text-slate-500">Estado: {consolidatedStatusLabel(item.status)}</p>
                  {item.notes ? <p className="text-xs text-slate-500">Nota admin: {item.notes}</p> : null}
                </article>
              ))}
              {!consolidatedReports.length ? (
                <p className="text-sm text-slate-500">Aun no has enviado consolidados.</p>
              ) : null}
            </section>
          </div>
        </ModalShell>
      ) : null}

      {removedMaterialDraft ? (
        <UndoToast
          message={`Material eliminado: ${removedMaterialDraft.name}`}
          onUndo={undoRemoveMaterialDraft}
          onClose={() => setRemovedMaterialDraft(null)}
          positionClassName="fixed bottom-4 right-4 z-50 w-[min(94vw,560px)] rounded-xl border border-slate-200 bg-slate-900/95 px-3 py-3 shadow-2xl backdrop-blur sm:bottom-6 sm:right-6 sm:px-4"
        />
      ) : null}
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
      <article className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 text-sm shadow-2xl">
        <header className="mb-4 flex items-center justify-between">
          <h3 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
            <Anchor className="h-4 w-4" />
            {title}
          </h3>
          <button onClick={onClose} className="rounded-lg border border-slate-300 p-1.5">
            <X className="h-4 w-4" />
          </button>
        </header>
        {children}
      </article>
    </section>
  );
}

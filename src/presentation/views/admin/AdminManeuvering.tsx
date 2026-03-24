"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Filter,
  Plus,
  Copy,
  Menu,
  Search,
  Ship as ShipIcon,
  Undo2,
  XCircle,
  X,
} from "lucide-react";
import {
  addHours,
  addDays,
  addMonths,
  addWeeks,
  format,
  isSameDay,
  isWithinInterval,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import {
  ConsolidatedReport,
  ConsolidatedStatus,
} from "@/src/domain/entities/ConsolidatedReport";
import { Maneuver, ManeuverStatus, ManeuverType } from "@/src/domain/entities/Maneuver";
import type { Ship as ShipEntity, ShipType } from "@/src/domain/entities/Ship";
import { TugName, UserProfile } from "@/src/domain/entities/UserProfile";
import { createManeuverUseCase } from "@/src/application/use-cases/createManeuver";
import { updateManeuverUseCase } from "@/src/application/use-cases/updateManeuver";
import { FirestoreConsolidatedReportRepository } from "@/src/infrastructure/repositories/FirestoreConsolidatedReportRepository";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";
import { FirestoreUserRepository } from "@/src/infrastructure/repositories/FirestoreUserRepository";
import { FirestoreShipRepository } from "@/src/infrastructure/repositories/FirestoreShipRepository";
import { notifyCaptain } from "@/src/infrastructure/services/NotificationService";
import { exportManeuversToExcel } from "@/src/infrastructure/services/excel";
import { db } from "@/src/infrastructure/firebase";
import {
  DEFAULT_SHIFT_SETTINGS,
  getCycleInfo,
  getRotationSnapshot,
  getNextSnapshots,
  getZoneForTug,
  getZoneForTerminal,
  ShiftSettings,
} from "@/src/shared/rotation";
import {
  getTugOptions,
  maneuverTypeLabel,
  normalizeTugName,
  tugColorMap,
  tugHeaderSelectClass,
  tugInputSelectClass,
} from "@/src/shared/constants";
import { formatEs } from "@/src/shared/date";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { ConsolidatedButton } from "@/src/presentation/components/consolidated/ConsolidatedButton";
import { consolidatedStatusLabel } from "@/src/presentation/components/consolidated/status";
import { UndoToast } from "@/src/presentation/components/feedback/UndoToast";
import { AutocompleteInput } from "../../components/forms/AutocompleteInput";
import { FriendlySelect } from "../../components/forms/FriendlySelect";
import { PickerInput } from "../../components/forms/PickerInput";
import { AppHeader } from "../../components/AppHeader";
import { TurnosModal } from "../../components/admin/TurnosModal";
import { NavesModal } from "../../components/admin/NavesModal";
import { MonthCalendar, WeekCalendar } from "@/src/presentation/views/admin/AdminCalendars";
import {
  AdminViewMode,
  ADMIN_VIEW_MODE_OPTIONS_DESKTOP,
  ADMIN_VIEW_MODE_OPTIONS_MOBILE,
  bargeNames,
  bargeTerminalOptions,
  calculateEndTimeFromHHmm,
  calculateRequiredTugs,
  CreateMode,
  defaultDraft,
  DeletedBatch,
  DIAS_SEMANA,
  getManeuverDateYmd,
  getManeuverEndTime,
  getManeuverStart,
  getManeuverStartTime,
  GPC_TUGS,
  groupManeuversByDay,
  ManeuverDraft,
  MESES,
  normalizeShiftSettings,
  obtenerNombreDia,
  parseYMD,
  renderLocationForManeuver,
  resetCreateDraft,
  ShiftSaveState,
  terminals,
  toYMD,
} from "@/src/presentation/views/admin/adminViewSupport";

const maneuverRepository = new FirestoreManeuverRepository();
const userRepository = new FirestoreUserRepository();
const consolidatedRepository = new FirestoreConsolidatedReportRepository();
const shipRepository = new FirestoreShipRepository();

export function AdminManeuvering({
  currentUser,
  onLogout,
}: {
  currentUser: UserProfile;
  onLogout: () => Promise<void>;
}) {
  function getHeaderActionButtonClass(active: boolean, compact = false): string {
    const base = compact
      ? "inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold"
      : "inline-flex transform items-center gap-2 rounded-xl border px-6 py-3 text-sm font-semibold transition hover:scale-105";

    return `${base} ${
      active
        ? "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-300/70"
        : "border-slate-300 bg-white text-slate-700 shadow-sm hover:border-blue-300 hover:text-blue-700"
    }`;
  }

  function getModeButtonClass(active: boolean, mobile = false): string {
    const inactive = mobile ? "bg-slate-100 text-gray-600" : "bg-slate-100/90 text-gray-600";
    return `rounded-lg px-3 py-2 text-sm font-semibold transition ${
      active ? "bg-white text-blue-600 shadow-md" : inactive
    }`;
  }

  const isAdmin = currentUser.role === "admin";
  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);
  const [captains, setCaptains] = useState<UserProfile[]>([]);

  const [viewMode, setViewMode] = useState<AdminViewMode>("general");
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTug, setSelectedTug] = useState<string | "all">("all");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(new Set());
  const [deletedBatch, setDeletedBatch] = useState<DeletedBatch | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<Maneuver | null>(null);
  const [editingItem, setEditingItem] = useState<Maneuver | null>(null);
  const [editingMode, setEditingMode] = useState<"edit" | "duplicate">("edit");

  const [showCreateTypeModal, setShowCreateTypeModal] = useState(false);
  const [showCreateFormModal, setShowCreateFormModal] = useState(false);
  const [createDraft, setCreateDraft] = useState<ManeuverDraft>(defaultDraft);
  const [showVesselDropdown, setShowVesselDropdown] = useState(false);

  const [showBulkEditModal, setShowBulkEditModal] = useState(false);
  const [bulkMode, setBulkMode] = useState<"edit" | "duplicate">("edit");
  const [bulkTerminal, setBulkTerminal] = useState("");
  const [bulkDate, setBulkDate] = useState("");
  const [bulkTime, setBulkTime] = useState("");
  const [bulkStatus, setBulkStatus] = useState<"" | ManeuverStatus>("");

  const [showShiftsModal, setShowShiftsModal] = useState(false);
  const [shiftSettings, setShiftSettings] = useState<ShiftSettings>(DEFAULT_SHIFT_SETTINGS);
  const [persistedShiftSettings, setPersistedShiftSettings] = useState<ShiftSettings>(
    DEFAULT_SHIFT_SETTINGS
  );
  const [shiftSaveState, setShiftSaveState] = useState<ShiftSaveState>("idle");
  const [shiftEditMode, setShiftEditMode] = useState(false);
  const [shiftNow, setShiftNow] = useState(new Date());

  const [showConsolidatedModal, setShowConsolidatedModal] = useState(false);
  const [consolidatedReports, setConsolidatedReports] = useState<ConsolidatedReport[]>([]);
  const [showShipsModal, setShowShipsModal] = useState(false);
  const [ships, setShips] = useState<ShipEntity[]>([]);
  const [pendingShipDeleteIds, setPendingShipDeleteIds] = useState<Set<string>>(new Set());
  const [deletedShipsBatch, setDeletedShipsBatch] = useState<{
    items: ShipEntity[];
    expiresAt: number;
  } | null>(null);
  const [shipDeleteError, setShipDeleteError] = useState<string | null>(null);
  const [shipName, setShipName] = useState("");
  const [shipAgency, setShipAgency] = useState("");
  const [shipType, setShipType] = useState<ShipType>("Buque");
  const [shipLength, setShipLength] = useState("");
  const [shipTugCount, setShipTugCount] = useState(1);
  const [shipTugCountManual, setShipTugCountManual] = useState(false);
  const [shipError, setShipError] = useState("");
  const [savingShip, setSavingShip] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    const unsubManeuvers = maneuverRepository.subscribeAll(setManeuvers);
    const unsubCaptains = isAdmin
      ? userRepository.subscribeByRole("capitan", setCaptains)
      : () => undefined;
    const unsubConsolidated = isAdmin
      ? consolidatedRepository.subscribeAll(setConsolidatedReports)
      : () => undefined;
    const unsubShips = shipRepository.subscribeAll(setShips);
    const unsubShifts = onSnapshot(doc(db, "settings", "shifts"), (snapshot) => {
      if (!snapshot.exists()) {
        setPersistedShiftSettings(DEFAULT_SHIFT_SETTINGS);
        setShiftSettings(DEFAULT_SHIFT_SETTINGS);
        return;
      }

      const data = normalizeShiftSettings(snapshot.data() as ShiftSettings);
      setPersistedShiftSettings(data);
      setShiftSettings(data);
    });

    return () => {
      unsubManeuvers();
      unsubCaptains();
      unsubConsolidated();
      unsubShips();
      unsubShifts();
    };
  }, [isAdmin]);

  useEffect(() => {
    if (showShiftsModal) {
      setShiftSettings(persistedShiftSettings);
      setShiftSaveState("idle");
      setShiftEditMode(false);
      setShiftNow(new Date());
    }
  }, [showShiftsModal, persistedShiftSettings]);

  useEffect(() => {
    if (!showShiftsModal) {
      return;
    }

    const timer = window.setInterval(() => {
      setShiftNow(new Date());
    }, 60000);

    return () => window.clearInterval(timer);
  }, [showShiftsModal]);

  useEffect(() => {
    if (!deletedBatch) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setDeletedBatch(null);
    }, Math.max(0, deletedBatch.expiresAt - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [deletedBatch]);

  useEffect(() => {
    if (!deletedShipsBatch) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setDeletedShipsBatch(null);
    }, Math.max(0, deletedShipsBatch.expiresAt - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [deletedShipsBatch]);

  useEffect(() => {
    if (!deleteError) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setDeleteError(null);
    }, 6000);

    return () => window.clearTimeout(timeout);
  }, [deleteError]);

  useEffect(() => {
    if (!shipDeleteError) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setShipDeleteError(null);
    }, 6000);

    return () => window.clearTimeout(timeout);
  }, [shipDeleteError]);

  useEffect(() => {
    setSearchTerm("");
    setSelectedIds(new Set());
  }, [viewMode]);

  useEffect(() => {
    setShowMobileMenu(false);
  }, [viewMode]);

  const tugFilterOptions = useMemo(
    () => getTugOptions(maneuvers.map((item) => item.tug), { includeAllOption: true }),
    [maneuvers]
  );

  const manualTugOptions = useMemo(
    () => getTugOptions([], { includePlaceholderOption: true }),
    []
  );

  const requiredTugOptions = useMemo(() => getTugOptions([]), []);

  const filteredManeuvers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return maneuvers
      .filter((item) => !pendingDeleteIds.has(item.id))
      .filter((item) =>
        selectedTug === "all"
          ? true
          : normalizeTugName(item.tug) === normalizeTugName(selectedTug)
      )
      .filter((item) => {
        if (!q) {
          return true;
        }

        const target = [item.vesselName, item.tug, item.agency, item.service, item.notes ?? ""]
          .join(" ")
          .toLowerCase();

        return target.includes(q);
      })
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [maneuvers, pendingDeleteIds, searchTerm, selectedTug]);

  const rows = useMemo(() => {
    if (viewMode === "general") {
      return filteredManeuvers;
    }

    if (viewMode === "day") {
      return filteredManeuvers.filter((item) => isSameDay(new Date(item.scheduledAt), calendarDate));
    }

    if (viewMode === "week") {
      const start = startOfWeek(calendarDate, { weekStartsOn: 1 });
      const end = addDays(start, 6);
      return filteredManeuvers.filter((item) =>
        isWithinInterval(new Date(item.scheduledAt), { start, end })
      );
    }

    const monthStart = startOfMonth(calendarDate);
    return filteredManeuvers.filter((item) => {
      const date = new Date(item.scheduledAt);
      return date.getMonth() === monthStart.getMonth() && date.getFullYear() === monthStart.getFullYear();
    });
  }, [filteredManeuvers, calendarDate, viewMode]);

  const dateLabel = useMemo(() => {
    if (viewMode === "general") {
      return "Vista general";
    }

    if (viewMode === "month") {
      return formatEs(calendarDate, "MMMM 'de' yyyy");
    }

    if (viewMode === "week") {
      return formatEs(calendarDate, "'Semana de' dd MMMM yyyy");
    }

    return formatEs(calendarDate, "EEEE, dd 'de' MMMM 'de' yyyy");
  }, [calendarDate, viewMode]);

  const viewTitle = useMemo(() => {
    if (viewMode === "general") {
      return "Todas las Maniobras";
    }

    if (viewMode === "day") {
      return `Maniobras del ${formatEs(calendarDate, "EEEE dd 'de' MMMM yyyy")}`;
    }

    if (viewMode === "week") {
      return "Maniobras de la Semana";
    }

    return "Maniobras del Mes";
  }, [calendarDate, viewMode]);

  const consolidatedStats = useMemo(() => {
    return {
      pending: consolidatedReports.filter((item) => item.status === "pending").length,
      approved: consolidatedReports.filter((item) => item.status === "approved").length,
      rejected: consolidatedReports.filter((item) => item.status === "rejected").length,
    };
  }, [consolidatedReports]);

  const selectedBuqueOnly = useMemo(() => {
    const selected = maneuvers.filter((item) => selectedIds.has(item.id));
    return selected.length > 0 && selected.every((item) => item.type !== "movimiento_barcaza");
  }, [maneuvers, selectedIds]);

  const agencySuggestions = useMemo(() => {
    const maneuverValues = maneuvers
      .map((item) => item.agency?.trim())
      .filter((item): item is string => Boolean(item));
    const shipValues = ships
      .map((item) => item.agency?.trim())
      .filter((item): item is string => Boolean(item));
    return Array.from(new Set([...maneuverValues, ...shipValues])).sort((a, b) => a.localeCompare(b));
  }, [maneuvers, ships]);

  const serviceSuggestions = useMemo(() => {
    const values = maneuvers
      .map((item) => item.service?.trim())
      .filter((item): item is string => Boolean(item));
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
  }, [maneuvers]);

  const vesselSuggestions = useMemo(() => {
    const fromManeuvers = maneuvers
      .map((item) => item.vesselName?.trim())
      .filter((item): item is string => Boolean(item));
    const fromShips = ships.map((item) => item.name?.trim()).filter((item): item is string => Boolean(item));
    return Array.from(new Set([...fromManeuvers, ...fromShips, ...bargeNames])).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [maneuvers, ships]);

  const vesselDropdownOptions = useMemo(() => {
    const q = createDraft.vesselName.trim().toLowerCase();

    if (q.length < 3) {
      return [] as Array<{ name: string; detail: string | null }>;
    }

    const fromShips = ships
      .filter((item) => item.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((item) => ({
        name: item.name,
        detail: `${item.agency ? `Agencia: ${item.agency} • ` : ""}Eslora: ${item.lengthMeters.toFixed(2)}m • ${item.tugCount} remolcadores`,
      }));

    return fromShips.slice(0, 6);
  }, [createDraft.vesselName, ships]);

  const parsedShipLength = Number(shipLength);
  const shipLengthIsValid = Number.isFinite(parsedShipLength) && parsedShipLength > 0;
  const requiredTugCount = calculateRequiredTugs(
    shipType,
    shipLengthIsValid ? parsedShipLength : 0
  );

  useEffect(() => {
    if (!shipTugCountManual) {
      setShipTugCount(requiredTugCount);
    }
  }, [requiredTugCount, shipTugCountManual]);

  function getShiftDateKey(dateStr: string, timeStr: string): string {
    if (!dateStr) {
      return format(new Date(), "yyyy-MM-dd");
    }

    const source = new Date(`${dateStr}T${timeStr || "00:00"}:00`);
    const shifted = new Date(source.getTime() - 8 * 60 * 60 * 1000);
    return format(shifted, "yyyy-MM-dd");
  }

  function resolveTugsForManeuver(dateStr: string, timeStr: string, terminal: string, tugCount: number): TugName[] {
    const dateKey = getShiftDateKey(dateStr, timeStr);
    const dateRef = new Date(`${dateKey}T00:00:00`);
    const byZone = GPC_TUGS.reduce<Record<"SPRC" | "CTC" | "BARCAZA", TugName[]>>(
      (acc, tug) => {
        const zone = getZoneForTug(shiftSettings, tug, dateRef);
        acc[zone].push(tug);
        return acc;
      },
      { SPRC: [], CTC: [], BARCAZA: [] }
    );

    if (tugCount >= 3) {
      return [...GPC_TUGS];
    }

    if (tugCount === 2) {
      const pair = [
        byZone.SPRC[0],
        byZone.CTC[0],
      ].filter((item): item is TugName => Boolean(item));

      if (pair.length === 2) {
        return pair;
      }

      return [...GPC_TUGS.slice(0, 2)];
    }

    const targetZone = getZoneForTerminal(terminal);
    const preferred = byZone[targetZone][0];
    return [preferred ?? GPC_TUGS[0]];
  }

  function resolveBargeTugByShift(dateStr: string, timeStr: string): TugName {
    const dateKey = getShiftDateKey(dateStr, timeStr);
    const dateRef = new Date(`${dateKey}T00:00:00`);
    const inBargeZone = GPC_TUGS.find((tug) => getZoneForTug(shiftSettings, tug, dateRef) === "BARCAZA");
    return inBargeZone ?? "DON ANIBAL";
  }

  function calculateShiftRotation(dateStr: string, terminal: string, timeStr = "08:00"): TugName {
    return resolveTugsForManeuver(dateStr, timeStr, terminal, 1)[0];
  }

  function updateTugCountFromShip(vesselName: string) {
    if (createDraft.mode !== "buque") {
      return;
    }

    const normalized = vesselName.trim().toLowerCase();
    if (!normalized) {
      return;
    }

    const matchedShip = ships.find((ship) => ship.name.trim().toLowerCase() === normalized);
    if (!matchedShip) {
      return;
    }

    const recommended = Math.min(3, Math.max(1, matchedShip.tugCount || 1));
    setCreateDraft((prev) => {
      const resolved = prev.terminal
        ? resolveTugsForManeuver(
            prev.scheduledDate || format(new Date(), "yyyy-MM-dd"),
            prev.scheduledTime || "08:00",
            prev.terminal,
            recommended
          )
        : [prev.tug];

      return {
        ...prev,
        tugCount: recommended,
        agency: matchedShip.agency?.trim() ? matchedShip.agency : prev.agency,
        tug: prev.tugMode === "auto" ? resolved[0] : prev.tug,
      };
    });
  }

  function resolveEditTugByShift(item: Maneuver, dateStr: string, timeStr: string, terminal: string): TugName {
    if (!dateStr || !timeStr) {
      return item.tug;
    }

    if (item.type === "movimiento_barcaza") {
      return resolveBargeTugByShift(dateStr, timeStr);
    }

    if (!terminal) {
      return item.tug;
    }

    return resolveTugsForManeuver(dateStr, timeStr, terminal, 1)[0];
  }

  function getDateTimePartsFromScheduledAt(scheduledAtIso: string): { dateStr: string; timeStr: string } {
    const date = new Date(scheduledAtIso);
    return {
      dateStr: format(date, "yyyy-MM-dd"),
      timeStr: format(date, "HH:mm"),
    };
  }

  function resolveTugForManeuverByShift(
    item: Maneuver,
    overrides?: { dateStr?: string; timeStr?: string; terminal?: string }
  ): TugName {
    const { dateStr, timeStr } = getDateTimePartsFromScheduledAt(item.scheduledAt);

    return resolveEditTugByShift(
      item,
      overrides?.dateStr ?? dateStr,
      overrides?.timeStr ?? timeStr,
      overrides?.terminal ?? item.terminal ?? ""
    );
  }

  function buildScheduledIso(dateStr: string, timeStr: string): string {
    return new Date(`${dateStr}T${timeStr}`).toISOString();
  }

  function setModeAndSuggest(mode: CreateMode) {
    setCreateDraft((prev) => ({
      ...prev,
      mode,
      tug: "",
      tugMode: "auto",
      tugCount: 1,
      movementType: "",
      type: mode === "buque" ? "" : "movimiento_barcaza",
      terminal: "",
      terminalTo: "",
      agency: "",
      service: "",
      vesselName: "",
      scheduledDate: "",
      scheduledTime: "",
      notes: "",
      captainUid: "",
    }));
    setShowCreateTypeModal(false);
    setShowCreateFormModal(true);
  }

  function closeCreateTypeModal() {
    setShowCreateTypeModal(false);
  }

  function closeCreateFormModal() {
    setShowCreateFormModal(false);
    setShowVesselDropdown(false);
    setCreateDraft(resetCreateDraft());
  }

  const shiftPreview = useMemo(() => getNextSnapshots(shiftSettings, new Date()), [shiftSettings]);

  const currentTurnStartDate = useMemo(() => {
    const { diffDays } = getCycleInfo(shiftSettings, shiftNow);
    const fullCycles = Math.floor(diffDays / 3);
    const start = new Date(`${shiftSettings.startDate}T00:00:00`);
    return addDays(start, fullCycles * 3);
  }, [shiftSettings, shiftNow]);

  const upcomingTurnSnapshots = useMemo(() => {
    return Array.from({ length: 20 }, (_, index) => {
      const turnNumber = index + 1;
      const date = addDays(currentTurnStartDate, turnNumber * 3);

      return {
        turnNumber,
        snapshot: getRotationSnapshot(shiftSettings, date),
      };
    });
  }, [shiftSettings, currentTurnStartDate]);

  const shiftDirty = useMemo(() => {
    return JSON.stringify(shiftSettings) !== JSON.stringify(persistedShiftSettings);
  }, [shiftSettings, persistedShiftSettings]);

  const canSaveCreate = useMemo(() => {
    const hasBase =
      Boolean(createDraft.vesselName.trim()) &&
      Boolean(createDraft.scheduledDate) &&
      Boolean(createDraft.scheduledTime);

    if (createDraft.mode === "buque") {
      return (
        hasBase &&
        Boolean((createDraft.terminal || createDraft.terminalTo).trim()) &&
        Boolean(createDraft.agency.trim()) &&
        Boolean(createDraft.type)
      );
    }

    const hasBargeTerminals =
      createDraft.movementType === "intraterminal"
        ? Boolean(createDraft.terminal.trim()) && Boolean(createDraft.terminalTo.trim())
        : createDraft.movementType === "cambio_muelle"
          ? Boolean(createDraft.terminal.trim())
          : false;

    return hasBase && Boolean(createDraft.movementType) && hasBargeTerminals;
  }, [createDraft]);

  async function saveNewManeuver(): Promise<void> {
    const isBarge = createDraft.mode === "barcaza";
    const resolvedAgency = isBarge
      ? createDraft.agency.trim() || "BARCAZA"
      : createDraft.agency.trim();
    const resolvedService = isBarge
      ? createDraft.service.trim() || "-"
      : createDraft.service.trim();
    const resolvedTerminal = isBarge ? createDraft.terminal : createDraft.terminal || createDraft.terminalTo;
    const resolvedTerminalTo =
      isBarge && createDraft.movementType === "intraterminal" ? createDraft.terminalTo : undefined;

    if (
      !resolvedAgency ||
      !createDraft.vesselName ||
      !resolvedTerminal ||
      !createDraft.scheduledDate ||
      !createDraft.scheduledTime ||
      (isBarge && !createDraft.movementType) ||
      (isBarge && createDraft.movementType === "intraterminal" && !resolvedTerminalTo) ||
      (!isBarge && !createDraft.type)
    ) {
      return;
    }

    const captainName = captains.find((item) => item.uid === createDraft.captainUid)?.fullName;
    const start = new Date(`${createDraft.scheduledDate}T${createDraft.scheduledTime}`);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const selectedBargeTug: TugName =
      createDraft.tug || resolveBargeTugByShift(createDraft.scheduledDate, createDraft.scheduledTime);

    const autoTugs = !isBarge
      ? resolveTugsForManeuver(
          createDraft.scheduledDate,
          createDraft.scheduledTime,
          resolvedTerminal,
          createDraft.tugCount
        )
      : [selectedBargeTug];
    const resolvedTugs = !isBarge
      ? createDraft.tugMode === "manual" && createDraft.tugCount === 1
        ? [createDraft.tug || autoTugs[0]]
        : autoTugs
      : (() => {
          const shiftBargeTug = resolveBargeTugByShift(createDraft.scheduledDate, createDraft.scheduledTime);
          if (selectedBargeTug === shiftBargeTug) {
            return Array.from(new Set<TugName>([selectedBargeTug, "DON ANIBAL"]));
          }

          if (selectedBargeTug === "DON ANIBAL") {
            return Array.from(new Set<TugName>(["DON ANIBAL", shiftBargeTug]));
          }

          return [selectedBargeTug];
        })();

    const nowIso = new Date().toISOString();
    const payloads: Array<Omit<Maneuver, "id">> = resolvedTugs.map((tug) => ({
      agency: resolvedAgency,
      service: resolvedService,
      vesselName: createDraft.vesselName,
      type: (isBarge ? "movimiento_barcaza" : createDraft.type || "atraque") as ManeuverType,
      tug,
      captainUid: createDraft.captainUid || undefined,
      captainName,
      scheduledAt: start.toISOString(),
      status: "programada",
      createdBy: currentUser.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
      notes: createDraft.notes,
      terminal: resolvedTerminal,
      terminalTo: resolvedTerminalTo,
      estimatedEndAt: end.toISOString(),
    }));

    await Promise.all(payloads.map((payload) => createManeuverUseCase(maneuverRepository, payload)));
    if (createDraft.captainUid) {
      await notifyCaptain(createDraft.captainUid, `Nueva maniobra asignada: ${createDraft.vesselName}`);
    }

    setShowCreateFormModal(false);
    setCreateDraft(resetCreateDraft());
  }

  async function saveEdit(item: Maneuver): Promise<void> {
    await updateManeuverUseCase(maneuverRepository, item.id, {
      tug: item.tug,
      agency: item.agency,
      service: item.service,
      vesselName: item.vesselName,
      scheduledAt: item.scheduledAt,
      estimatedEndAt: item.estimatedEndAt,
      notes: item.notes,
      terminal: item.terminal,
      terminalTo: item.terminalTo,
      status: item.status,
      updatedAt: new Date().toISOString(),
    });
  }

  function closeEditingModal() {
    setEditingItem(null);
    setEditingMode("edit");
  }

  async function saveEditingDraft(item: Maneuver): Promise<void> {
    const nextItem = {
      ...item,
      tug: resolveTugForManeuverByShift(item),
    };

    if (editingMode === "duplicate") {
      const { id: _ignoredId, ...base } = nextItem;
      const copy: Omit<Maneuver, "id"> = {
        ...base,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: currentUser.uid,
      };
      await createManeuverUseCase(maneuverRepository, copy);
      closeEditingModal();
      return;
    }

    await saveEdit(nextItem);
    closeEditingModal();
  }

  function applyAutocompleteFromHistory(vesselName: string) {
    const normalized = vesselName.trim().toLowerCase();
    if (!normalized) {
      return;
    }

    const latest = maneuvers
      .filter((item) => item.vesselName.trim().toLowerCase() === normalized)
      .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())[0];

    if (!latest) {
      return;
    }

    setCreateDraft((prev) => {
      const nextTerminal = prev.terminal || latest.terminal;
      return {
        ...prev,
        agency: prev.agency || latest.agency || prev.agency,
        service: prev.service || latest.service || prev.service,
        terminal: prev.terminal || latest.terminal || prev.terminal,
        terminalTo: prev.mode === "barcaza" ? prev.terminalTo || latest.terminalTo || prev.terminalTo : prev.terminalTo,
        tug:
          prev.tugMode === "auto" && nextTerminal
            ? calculateShiftRotation(
                prev.scheduledDate || format(new Date(), "yyyy-MM-dd"),
                nextTerminal,
                prev.scheduledTime || "08:00"
              )
            : prev.tug,
      };
    });

    updateTugCountFromShip(vesselName);
  }


  function toggleSelectManeuver(id: string, event: MouseEvent<HTMLElement>) {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    if (isAdmin && selectedIds.size > 0) {
      event.stopPropagation();
      toggleSelection(id, !selectedIds.has(id));
      return;
    }

    if (isAdmin && (event.ctrlKey || event.metaKey)) {
      event.stopPropagation();
      toggleSelection(id, !selectedIds.has(id));
      return;
    }

    const maneuver = maneuvers.find((item) => item.id === id);
    if (maneuver) {
      setSelectedDetail(maneuver);
    }
  }

  function toggleSelectionInvert(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function startLongPressSelection(id: string) {
    if (!isAdmin) {
      return;
    }

    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([10, 20, 10]);
      }
      toggleSelectionInvert(id);
    }, 2500);
  }

  function stopLongPressSelection() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function getDayManeuvers(date: Date): Maneuver[] {
    const dateStr = toYMD(date);

    return filteredManeuvers
      .filter((item) => getManeuverDateYmd(item) === dateStr)
      .sort((a, b) => getManeuverStart(a).getTime() - getManeuverStart(b).getTime());
  }

  function toggleSelection(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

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

  async function removeManeuver(id: string) {
    const target = maneuvers.find((item) => item.id === id);
    if (target) {
      setDeletedBatch({ items: [target], expiresAt: Date.now() + 5000 });
    }
    setDeleteError(null);

    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setSelectedDetail(null);

    try {
      await maneuverRepository.remove(id);
    } catch (error) {
      console.error("Error eliminando maniobra", error);
      setDeletedBatch(null);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setDeleteError(`No se pudo eliminar la maniobra (${id}). ${message}`);
    } finally {
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function bulkDelete() {
    const selected = maneuvers.filter((item) => selectedIds.has(item.id));
    if (!selected.length) {
      return;
    }

    setDeletedBatch({ items: selected, expiresAt: Date.now() + 5000 });
    setDeleteError(null);

    const selectedIdSet = new Set(selected.map((item) => item.id));
    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      selected.forEach((item) => next.add(item.id));
      return next;
    });
    setSelectedIds(new Set());

    try {
      await Promise.all(selected.map((item) => maneuverRepository.remove(item.id)));
    } catch (error) {
      console.error("Error eliminando maniobras", error);
      setDeletedBatch(null);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setDeleteError(`No se pudieron eliminar ${selected.length} maniobras. ${message}`);
    } finally {
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        selectedIdSet.forEach((id) => next.delete(id));
        return next;
      });
    }
  }

  function closeBulkModal() {
    setShowBulkEditModal(false);
    setBulkMode("edit");
    setBulkTerminal("");
    setBulkDate("");
    setBulkTime("");
    setBulkStatus("");
  }

  function openBulkModal(mode: "edit" | "duplicate") {
    setBulkMode(mode);
    setShowBulkEditModal(true);
  }

  async function applyBulkDuplicate() {
    const selected = maneuvers.filter((item) => selectedIds.has(item.id));
    if (!selected.length) {
      return;
    }

    setDeleteError(null);

    try {
      await Promise.all(
        selected.map((item) => {
          const oldStart = new Date(item.scheduledAt);
          const datePart = bulkDate || format(oldStart, "yyyy-MM-dd");
          const timePart = bulkTime || format(oldStart, "HH:mm");
          const nextStart = new Date(`${datePart}T${timePart}`);

          const oldEnd = item.estimatedEndAt
            ? new Date(item.estimatedEndAt)
            : new Date(oldStart.getTime() + 60 * 60 * 1000);
          const durationMs = Math.max(0, oldEnd.getTime() - oldStart.getTime());
          const nextTerminal =
            bulkTerminal && item.type !== "movimiento_barcaza" ? bulkTerminal : item.terminal;
          const nextTug = resolveTugForManeuverByShift(item, {
            dateStr: datePart,
            timeStr: timePart,
            terminal: nextTerminal ?? "",
          });

          const { id: _ignoredId, ...base } = item;
          const copy: Omit<Maneuver, "id"> = {
            ...base,
            terminal: nextTerminal,
            scheduledAt: nextStart.toISOString(),
            estimatedEndAt: new Date(nextStart.getTime() + durationMs).toISOString(),
            tug: nextTug,
            status: bulkStatus || item.status,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: currentUser.uid,
          };
          return createManeuverUseCase(maneuverRepository, copy);
        })
      );

      setSelectedIds(new Set());
      closeBulkModal();
    } catch (error) {
      console.error("Error duplicando maniobras", error);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setDeleteError(`No se pudieron duplicar ${selected.length} maniobras. ${message}`);
    }
  }

  async function undoDelete() {
    if (!deletedBatch) {
      return;
    }

    await Promise.all(
      deletedBatch.items.map((item) => {
        const { id: _id, ...payload } = item;
        return createManeuverUseCase(maneuverRepository, payload);
      })
    );

    setDeletedBatch(null);
  }

  async function applyBulkEdit() {
    const selected = maneuvers.filter((item) => selectedIds.has(item.id));

    await Promise.all(
      selected.map((item) => {
        const old = new Date(item.scheduledAt);
        const datePart = bulkDate || format(old, "yyyy-MM-dd");
        const timePart = bulkTime || format(old, "HH:mm");
        const nextTerminal =
          bulkTerminal && item.type !== "movimiento_barcaza" ? bulkTerminal : item.terminal ?? "";
        const patch: Partial<Maneuver> = {
          updatedAt: new Date().toISOString(),
        };

        if (bulkTerminal && item.type !== "movimiento_barcaza") {
          patch.terminal = bulkTerminal;
        }

        if (bulkStatus) {
          patch.status = bulkStatus;
        }

        if (bulkDate || bulkTime) {
          patch.scheduledAt = new Date(`${datePart}T${timePart}`).toISOString();
        }

        if (bulkTerminal || bulkDate || bulkTime) {
          patch.tug = resolveTugForManeuverByShift(item, {
            dateStr: datePart,
            timeStr: timePart,
            terminal: nextTerminal,
          });
        }

        return updateManeuverUseCase(maneuverRepository, item.id, patch);
      })
    );

    setBulkDate("");
    setBulkTime("");
    setBulkStatus("");
    closeBulkModal();
    setSelectedIds(new Set());
  }

  async function saveShiftSettings() {
    if (!shiftDirty) {
      return;
    }

    setShiftSaveState("saving");

    try {
      const normalizedSettings = normalizeShiftSettings(shiftSettings);
      await setDoc(doc(db, "settings", "shifts"), normalizedSettings);
      setPersistedShiftSettings(normalizedSettings);
      setShiftSettings(normalizedSettings);
      setShiftSaveState("success");
      setShiftEditMode(false);

      window.setTimeout(() => {
        setShowShiftsModal(false);
        setShiftSaveState("idle");
      }, 2000);
    } catch {
      setShiftSaveState("idle");
    }
  }

  async function updateConsolidatedStatus(
    id: string,
    status: ConsolidatedStatus,
    notes?: string
  ) {
    await consolidatedRepository.updateStatus(id, status, currentUser.uid, notes);
  }

  function normalizeMaterialName(value: string): string {
    return value.trim().toLowerCase();
  }

  async function findOrCreateMaterialId(name: string): Promise<string> {
    const normalizedName = normalizeMaterialName(name);
    const materialsRef = collection(db, "materials");
    const q = query(materialsRef, where("nameNormalized", "==", normalizedName), limit(1));
    const snap = await getDocs(q);

    if (!snap.empty) {
      return snap.docs[0].id;
    }

    const created = await addDoc(materialsRef, {
      name,
      nameNormalized: normalizedName,
      createdBy: currentUser.uid,
      createdAt: new Date().toISOString(),
    });

    return created.id;
  }

  async function approveConsolidatedMaterial(
    report: ConsolidatedReport,
    itemId: string,
    name: string
  ) {
    const materialId = await findOrCreateMaterialId(name);
    await consolidatedRepository.updateMaterialStatus(
      report.id,
      itemId,
      "approved",
      currentUser.uid,
      materialId
    );
  }

  async function rejectConsolidatedMaterial(report: ConsolidatedReport, itemId: string) {
    await consolidatedRepository.updateMaterialStatus(
      report.id,
      itemId,
      "rejected",
      currentUser.uid
    );
  }

  async function addShip(): Promise<void> {
    const trimmedName = shipName.trim();
    const trimmedAgency = shipAgency.trim();
    const lengthValue = Number(shipLength);

    if (!trimmedName) {
      setShipError("Ingresa el nombre de la nave.");
      return;
    }

    if (!trimmedAgency) {
      setShipError("Ingresa la agencia de la nave.");
      return;
    }

    if (!Number.isFinite(lengthValue) || lengthValue <= 0) {
      setShipError("La eslora debe ser un numero mayor a cero.");
      return;
    }

    if (![1, 2, 3].includes(shipTugCount)) {
      setShipError("Selecciona un numero valido de remolcadores.");
      return;
    }

    setShipError("");
    setSavingShip(true);

    try {
      await shipRepository.create({
        name: trimmedName,
        agency: trimmedAgency,
        type: shipType,
        lengthMeters: lengthValue,
        tugCount: shipTugCount,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString(),
      });

      setShipName("");
      setShipAgency("");
      setShipType("Buque");
      setShipLength("");
      setShipTugCount(1);
      setShipTugCountManual(false);
    } finally {
      setSavingShip(false);
    }
  }

  async function removeShip(id: string): Promise<void> {
    const target = ships.find((item) => item.id === id);
    if (target) {
      setDeletedShipsBatch({ items: [target], expiresAt: Date.now() + 5000 });
    }
    setShipDeleteError(null);

    setPendingShipDeleteIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    try {
      await shipRepository.remove(id);
    } catch (error) {
      setDeletedShipsBatch(null);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setShipDeleteError(`No se pudo eliminar la nave (${id}). ${message}`);
    } finally {
      setPendingShipDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function undoShipDelete() {
    if (!deletedShipsBatch) {
      return;
    }

    await Promise.all(
      deletedShipsBatch.items.map((item) => {
        const { id: _ignoredId, ...payload } = item;
        return shipRepository.create(payload);
      })
    );

    setDeletedShipsBatch(null);
  }

  return (
    <div onKeyDownCapture={handleEnterToNextField} className="flex h-full min-h-0 flex-col gap-5 overflow-hidden">
      <AppHeader
        user={currentUser}
        onLogout={onLogout}
        title="TugSync"
        subtitle="Gestion de Maniobras"
        profileIconClassName="flex h-[56px] w-[56px] items-center justify-center rounded-xl bg-blue-600 text-white shadow-md transition hover:bg-blue-700"
        triggerIcon={<ShipIcon className="h-8 w-8" />}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowMobileMenu((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-gradient-to-br from-slate-100 via-slate-300 to-slate-700 p-3 text-slate-900 lg:hidden"
              aria-label="Abrir menu movil"
              aria-expanded={showMobileMenu}
            >
              <Menu className="h-4 w-4" />
            </button>

            {isAdmin ? (
              <button
                onClick={() => setShowCreateTypeModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-300/70 lg:hidden"
              >
                <Plus className="h-4 w-4" />
                Nueva Maniobra
              </button>
            ) : null}

            <div className="hidden flex-wrap gap-3 lg:flex">
              {isAdmin ? (
                <button
                  onClick={() => setShowCreateTypeModal(true)}
                  className="inline-flex transform items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:scale-105 hover:bg-blue-700 hover:shadow-lg"
                >
                  <Plus className="h-4 w-4" />
                  Nueva Maniobra
                </button>
              ) : null}
              <button
                onClick={() => setShowShiftsModal(true)}
                className={getHeaderActionButtonClass(showShiftsModal)}
              >
                <CalendarDays className="h-4 w-4" />
                Turnos
              </button>
              <ConsolidatedButton
                onClick={() => setShowConsolidatedModal(true)}
                className={getHeaderActionButtonClass(showConsolidatedModal)}
              />
              {isAdmin ? (
                <button
                  onClick={() => setShowShipsModal(true)}
                  className={getHeaderActionButtonClass(showShipsModal)}
                >
                  <ShipIcon className="h-4 w-4" />
                  NAVES
                </button>
              ) : null}
            </div>
          </>
        }
      >

        {showMobileMenu ? (
          <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg shadow-slate-300/60 lg:hidden">
            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => {
                  setShowShiftsModal(true);
                  setShowMobileMenu(false);
                }}
                className={getHeaderActionButtonClass(showShiftsModal, true)}
              >
                <CalendarDays className="h-4 w-4" />
                Turnos
              </button>
              <ConsolidatedButton
                onClick={() => {
                  setShowConsolidatedModal(true);
                  setShowMobileMenu(false);
                }}
                className={getHeaderActionButtonClass(showConsolidatedModal, true)}
              />
              {isAdmin ? (
                <button
                  onClick={() => {
                    setShowShipsModal(true);
                    setShowMobileMenu(false);
                  }}
                  className={getHeaderActionButtonClass(showShipsModal, true)}
                >
                  <ShipIcon className="h-4 w-4" />
                  NAVES
                </button>
              ) : null}
            </div>

            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar por buque, remolcador, agencia..."
                className="w-full rounded-lg border-2 border-slate-200 py-2.5 pl-9 pr-10 text-sm outline-none transition focus:border-blue-500"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-2.5 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Limpiar busqueda"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </label>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-600">Resultados:</span>
              <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                {rows.length}
              </span>
            </div>

            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="h-4 w-4 text-slate-500" />
                Remolcador:
              </span>
              <FriendlySelect
                value={selectedTug}
                onChange={(nextValue) => setSelectedTug(nextValue as string | "all")}
                options={tugFilterOptions}
                className={`${tugHeaderSelectClass} w-full min-w-0`}
              />
            </label>

            <div className="rounded-xl border border-slate-200 bg-slate-100/80 p-1">
              {ADMIN_VIEW_MODE_OPTIONS_MOBILE.map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => {
                    setViewMode(mode);
                    setShowMobileMenu(false);
                  }}
                  className={getModeButtonClass(viewMode === mode, true)}
                >
                  {label}
                </button>
              ))}
            </div>

            {viewMode !== "general" ? (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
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
      </AppHeader>

      <section className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6 lg:block">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar por buque, remolcador, agencia..."
              className="w-full rounded-lg border-2 border-slate-200 py-2.5 pl-9 pr-10 text-sm outline-none transition focus:border-blue-500"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-2.5 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Limpiar busqueda"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-600">Resultados:</span>
            <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
              {rows.length}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
            <Filter className="h-4 w-4 text-slate-500" />
            <label className="flex items-center gap-2">
              Remolcador:
              <FriendlySelect
                value={selectedTug}
                onChange={(nextValue) => setSelectedTug(nextValue as string | "all")}
                options={tugFilterOptions}
                className={tugHeaderSelectClass}
              />
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            {ADMIN_VIEW_MODE_OPTIONS_DESKTOP.map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={getModeButtonClass(viewMode === mode)}
              >
                {label}
              </button>
            ))}
          </div>

          {viewMode !== "general" ? (
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <button
                onClick={() => moveDate("prev")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </button>
              <p className="w-full text-center text-sm font-semibold text-slate-700 sm:min-w-[220px] sm:w-auto">{dateLabel}</p>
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
      </section>

      <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-800 sm:text-2xl">{viewTitle}</h2>
          <p className="text-sm text-gray-500">{rows.length} maniobra(s) • Ctrl+Click para seleccionar multiples</p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-2">
          {viewMode === "week" ? (
            <WeekCalendar
              calendarDate={calendarDate}
              getDayManeuvers={getDayManeuvers}
              onOpenDay={(day) => {
                setCalendarDate(day);
                setViewMode("day");
              }}
              onSelectManeuver={toggleSelectManeuver}
              onLongPressSelect={toggleSelectionInvert}
            />
          ) : viewMode === "month" ? (
            <MonthCalendar
              calendarDate={calendarDate}
              getDayManeuvers={getDayManeuvers}
              onOpenDay={(day) => {
                setCalendarDate(day);
                setViewMode("day");
              }}
            />
          ) : (
            <div className="space-y-6">
            {Object.entries(groupManeuversByDay(rows)).map(([date, dayManeuvers]) => {
              const dateObj = parseYMD(date);
              const isToday = dateObj.toDateString() === new Date().toDateString();

              return (
                <div key={`${viewMode}-${date}`}>
                  <div className={`sticky top-0 z-10 mb-3 border-b-2 bg-white pb-3 ${isToday ? "border-blue-500" : "border-gray-200"}`}>
                    <div className="flex items-baseline gap-3">
                      <span className={`text-xs font-semibold uppercase tracking-wide ${isToday ? "text-blue-600" : "text-gray-500"}`}>
                        {obtenerNombreDia(dateObj)}
                      </span>
                      <span className={`text-2xl font-bold ${isToday ? "text-blue-600" : "text-gray-800"}`}>
                        {dateObj.getDate()}
                      </span>
                      <span className="text-sm text-gray-500">
                        {MESES[dateObj.getMonth()]} {dateObj.getFullYear()}
                      </span>
                      <span className="ml-auto text-xs text-gray-400">
                        {dayManeuvers.length} maniobra{dayManeuvers.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 pl-0 sm:space-y-3 sm:pl-3">
                    {dayManeuvers.map((item, index) => {
                      const isSelected = selectedIds.has(item.id);

                      return (
                        <div
                          key={`${viewMode}-${date}-${item.id}-${index}`}
                          className={`select-none cursor-pointer rounded-lg p-2 text-white shadow-md transition-all duration-200 hover:scale-[1.01] hover:shadow-lg sm:rounded-xl sm:p-4 ${
                            isSelected ? "scale-[1.01] ring-4 ring-blue-400" : ""
                          }`}
                          style={{
                            backgroundColor: tugColorMap[item.tug],
                            WebkitUserSelect: "none",
                            WebkitTouchCallout: "none",
                          }}
                          onClick={(event) => toggleSelectManeuver(item.id, event)}
                          onContextMenu={(event) => event.preventDefault()}
                          onTouchStart={() => startLongPressSelection(item.id)}
                          onTouchEnd={stopLongPressSelection}
                          onTouchCancel={stopLongPressSelection}
                        >
                          <div className="flex items-start gap-2 sm:gap-3">
                            <div className="min-w-[44px] flex-shrink-0 text-right sm:min-w-[60px]">
                              <div className="text-[12px] font-semibold leading-tight sm:text-sm">{getManeuverStartTime(item)}</div>
                              <div className="text-[10px] leading-tight opacity-80 sm:text-xs">{getManeuverEndTime(item)}</div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="mb-0.5 flex items-center gap-1.5 sm:mb-1 sm:gap-2">
                                <span className="truncate text-sm font-bold leading-tight sm:text-lg">{item.vesselName}</span>
                                <span className="flex-shrink-0 rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-medium backdrop-blur-sm sm:px-2 sm:text-xs">
                                  {item.tug}
                                </span>
                              </div>
                              {item.type === "movimiento_barcaza" ? (
                                <div className="text-[11px] font-medium leading-tight sm:text-sm">{renderLocationForManeuver(item)}</div>
                              ) : (
                                <div className="text-[11px] leading-tight opacity-95 sm:text-sm">
                                  {item.agency} • {item.service} • {maneuverTypeLabel[item.type].toUpperCase()} en {item.terminal ?? "N/A"}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {rows.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <ShipIcon className="mx-auto mb-4 h-16 w-16 opacity-50" />
                <p className="text-lg">No hay maniobras para mostrar en este periodo</p>
              </div>
            ) : null}
            </div>
          )}
        </div>
      </section>

      {isAdmin && selectedIds.size > 0 ? (
        <section className="rounded-2xl border border-blue-200/80 bg-blue-50/80 p-4 backdrop-blur">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-sm font-semibold text-blue-800">
              {selectedIds.size} maniobra(s) seleccionada(s)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openBulkModal("edit")}
                className="rounded-lg border border-blue-300/70 bg-gradient-to-b from-blue-500 to-blue-600 px-3 py-1.5 text-sm font-semibold text-white"
              >
                Editar Seleccion
              </button>
              <button
                onClick={() => openBulkModal("duplicate")}
                className="rounded-lg border border-emerald-300/70 bg-gradient-to-b from-emerald-500 to-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
              >
                Duplicar Seleccion
              </button>
              <button
                onClick={() => void bulkDelete()}
                className="rounded-lg border border-rose-300/70 bg-gradient-to-b from-rose-500 to-rose-600 px-3 py-1.5 text-sm font-semibold text-white"
              >
                Eliminar Seleccion
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {deletedBatch ? (
        <UndoToast
          message={`${deletedBatch.items.length} maniobra(s) eliminada(s)`}
          icon={<Bell className="h-4 w-4 text-white" />}
          onUndo={() => void undoDelete()}
          onClose={() => setDeletedBatch(null)}
        />
      ) : null}

      {deleteError ? (
        <section className="fixed bottom-24 left-1/2 z-50 w-[min(92vw,560px)] -translate-x-1/2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">{deleteError}</p>
            <button
              onClick={() => setDeleteError(null)}
              className="rounded-md border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              Cerrar
            </button>
          </div>
        </section>
      ) : null}

      {isAdmin && showCreateTypeModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeCreateTypeModal}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-4 shadow-2xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-6 text-center text-xl font-bold text-gray-800 sm:text-2xl">Que tipo de maniobra deseas crear?</h2>
            <div className="space-y-3">
              <button
                onClick={() => setModeAndSuggest("buque")}
                className="flex w-full transform items-center justify-center gap-3 rounded-xl border-2 border-blue-600 p-5 font-semibold text-blue-600 shadow-md transition-all hover:scale-105 hover:bg-blue-50 hover:shadow-lg"
              >
                <ShipIcon className="h-6 w-6" />
                Movimiento de Buque
              </button>
              <button
                onClick={() => setModeAndSuggest("barcaza")}
                className="flex w-full transform items-center justify-center gap-3 rounded-xl border-2 border-green-600 p-5 font-semibold text-green-600 shadow-md transition-all hover:scale-105 hover:bg-green-50 hover:shadow-lg"
              >
                <ShipIcon className="h-6 w-6" />
                Movimiento de Barcaza
              </button>
            </div>
            <button
              onClick={closeCreateTypeModal}
              className="mt-4 w-full rounded-xl bg-gray-200 p-3 font-semibold transition hover:bg-gray-300"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}

      {isAdmin && showCreateFormModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeCreateFormModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-2xl border border-[#b8cdfa] bg-[#f1f4f9] p-3 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between border-b border-[#c7d8fb] pb-4">
              <h2 className="text-2xl font-bold sm:text-3xl" style={{ color: "#1f4fb8" }}>
                {createDraft.mode === "buque" ? "Nueva Maniobra - Buque" : "Nueva Maniobra - Barcaza"}
              </h2>
              <button onClick={closeCreateFormModal} className="rounded-lg p-2 transition hover:bg-[#e7efff]">
                <X className="h-6 w-6" style={{ color: "#2f66dd" }} />
              </button>
            </div>

            {createDraft.mode === "buque" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Numero de Remolcadores *</span>
                  <FriendlySelect
                    value={String(createDraft.tugCount)}
                    onChange={(nextValue) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        tugCount: Number(nextValue),
                        tug:
                          prev.tugMode === "auto"
                            ? resolveTugsForManeuver(
                                prev.scheduledDate || format(new Date(), "yyyy-MM-dd"),
                                prev.scheduledTime || "08:00",
                                prev.terminal || "CTC",
                                Number(nextValue)
                              )[0]
                            : prev.tug,
                      }))
                    }
                    options={[
                      { value: "1", label: "1 Remolcador" },
                      { value: "2", label: "2 Remolcadores (SPRC + CTC)" },
                      { value: "3", label: "3 Remolcadores (SPRC + CTC + BARCAZA)" },
                    ]}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                  <p className="mt-1 text-xs text-[#2f66dd]">
                    Los remolcadores se asignaran automaticamente segun el turno del dia
                  </p>
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Agencia *</span>
                  <AutocompleteInput
                    listId="agency-suggestions"
                    value={createDraft.agency}
                    options={agencySuggestions}
                    onChange={(value) => setCreateDraft((prev) => ({ ...prev, agency: value }))}
                    placeholder="ej: CMA, OCN"
                    className="border-[#a9c6f8] px-3 py-2.5"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Servicio</span>
                  <AutocompleteInput
                    listId="service-suggestions"
                    value={createDraft.service}
                    options={serviceSuggestions}
                    onChange={(value) => setCreateDraft((prev) => ({ ...prev, service: value }))}
                    placeholder="ej: AMS, CHA"
                    className="border-[#a9c6f8] px-3 py-2.5"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Remolcador (opcional)</span>
                  <FriendlySelect
                    value={createDraft.tug}
                    onChange={(nextValue) => {
                      if (!nextValue) {
                        return;
                      }

                      setCreateDraft((prev) => ({
                        ...prev,
                        tugMode: "manual",
                        tug: nextValue as TugName,
                      }));
                    }}
                    options={manualTugOptions}
                    className={`${tugInputSelectClass} border-[#a9c6f8] transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20`}
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Motonave *</span>
                  <div className="relative">
                    <input
                      type="text"
                      value={createDraft.vesselName}
                      onFocus={() => {
                        if (createDraft.vesselName.trim().length >= 3) {
                          setShowVesselDropdown(true);
                        }
                      }}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCreateDraft((prev) => ({ ...prev, vesselName: value }));
                        setShowVesselDropdown(value.trim().length >= 3);
                        updateTugCountFromShip(value);
                      }}
                      onBlur={() => {
                        window.setTimeout(() => {
                          setShowVesselDropdown(false);
                          applyAutocompleteFromHistory(createDraft.vesselName);
                        }, 120);
                      }}
                      placeholder="ej: CMA CGM ALIAGA"
                      className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                    />

                    {showVesselDropdown && vesselDropdownOptions.length ? (
                      <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-[95] rounded-xl border border-[#a9c6f8] bg-white p-1 shadow-[0_12px_24px_rgba(15,23,42,0.18)]">
                        {vesselDropdownOptions.map((option) => (
                          <button
                            key={`vessel-option-${option.name}`}
                            type="button"
                            onMouseDown={(event) => {
                              event.preventDefault();
                              setCreateDraft((prev) => ({ ...prev, vesselName: option.name }));
                              setShowVesselDropdown(false);
                              updateTugCountFromShip(option.name);
                              applyAutocompleteFromHistory(option.name);
                            }}
                            className="w-full rounded-lg px-3 py-2 text-left transition hover:bg-[#edf3ff]"
                          >
                            <p className="text-sm font-semibold text-slate-800">{option.name}</p>
                            {option.detail ? <p className="text-xs text-slate-500">{option.detail}</p> : null}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Tipo de Maniobra *</span>
                  <FriendlySelect
                    value={createDraft.type}
                    onChange={(nextValue) =>
                      setCreateDraft((prev) => ({ ...prev, type: nextValue as ManeuverType | "" }))
                    }
                    options={[
                      { value: "", label: "Seleccionar tipo" },
                      { value: "atraque", label: "ATRAQUE" },
                      { value: "desatraque", label: "DESATRAQUE" },
                    ]}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Terminal *</span>
                  <FriendlySelect
                    value={createDraft.terminal}
                    onChange={(nextValue) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        terminal: nextValue,
                        tug:
                          prev.tugMode === "auto" && nextValue
                            ? resolveTugsForManeuver(
                                prev.scheduledDate || format(new Date(), "yyyy-MM-dd"),
                                prev.scheduledTime || "08:00",
                                nextValue,
                                prev.tugCount
                              )[0]
                            : prev.tug,
                      }))
                    }
                    options={[
                      { value: "", label: "Seleccionar terminal" },
                      ...terminals.map((terminal) => ({ value: terminal, label: terminal })),
                    ]}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Fecha *</span>
                  <PickerInput
                    type="date"
                    value={createDraft.scheduledDate}
                    onChange={(value) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        scheduledDate: value,
                        tug:
                          prev.tugMode === "auto" && prev.terminal
                            ? resolveTugsForManeuver(
                                value || format(new Date(), "yyyy-MM-dd"),
                                prev.scheduledTime || "08:00",
                                prev.terminal,
                                prev.tugCount
                              )[0]
                            : prev.tug,
                      }))
                    }
                    className="border-[#a9c6f8] px-3 py-2.5"
                    buttonClassName="text-[#2f66dd] hover:bg-[#e7efff]"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Hora de Inicio *</span>
                  <PickerInput
                    type="time"
                    step={300}
                    value={createDraft.scheduledTime}
                    onChange={(value) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        scheduledTime: value,
                        tug:
                          prev.tugMode === "auto" && prev.terminal
                            ? resolveTugsForManeuver(
                                prev.scheduledDate || format(new Date(), "yyyy-MM-dd"),
                                value || "08:00",
                                prev.terminal,
                                prev.tugCount
                              )[0]
                            : prev.tug,
                      }))
                    }
                    className="border-[#a9c6f8] px-3 py-2.5"
                    buttonClassName="text-[#2f66dd] hover:bg-[#e7efff]"
                  />
                </label>

                <label className="md:col-span-2">
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Notas</span>
                  <textarea
                    value={createDraft.notes}
                    onChange={(event) => setCreateDraft((prev) => ({ ...prev, notes: event.target.value }))}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                    rows={4}
                    placeholder="Informacion adicional..."
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label>
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Barcaza *</span>
                  <FriendlySelect
                    value={createDraft.vesselName}
                    onChange={(nextValue) => setCreateDraft((prev) => ({ ...prev, vesselName: nextValue }))}
                    options={[
                      { value: "", label: "Seleccionar barcaza" },
                      ...bargeNames.map((barge) => ({ value: barge, label: barge })),
                    ]}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Seleccionar Remolcador</span>
                  <FriendlySelect
                    value={createDraft.tug}
                    onChange={(nextValue) => {
                      if (!nextValue) {
                        return;
                      }

                      setCreateDraft((prev) => ({
                        ...prev,
                        tugMode: "manual",
                        tug: nextValue as TugName,
                      }));
                    }}
                    options={manualTugOptions}
                    className={`${tugInputSelectClass} border-[#a9c6f8] transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20`}
                  />
                  <p className="mt-1 text-xs text-[#2f66dd]">
                    Se asignara segun el turno del dia si queda en blanco. Puedes editarlo manualmente.
                  </p>
                </label>

                <label className="md:col-span-2">
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Tipo de Movimiento *</span>
                  <FriendlySelect
                    value={createDraft.movementType}
                    onChange={(nextValue) => {
                      if (nextValue === "intraterminal") {
                        setCreateDraft((prev) => ({
                          ...prev,
                          movementType: "intraterminal",
                          terminal: prev.terminal,
                          terminalTo: prev.terminalTo,
                          type: "movimiento_barcaza",
                        }));
                      } else {
                        setCreateDraft((prev) => ({
                          ...prev,
                          movementType: nextValue === "cambio_muelle" ? "cambio_muelle" : "",
                          terminal: prev.terminal,
                          terminalTo: "",
                          type: "movimiento_barcaza",
                        }));
                      }
                    }}
                    options={[
                      { value: "", label: "Seleccionar tipo de movimiento" },
                      { value: "intraterminal", label: "Intraterminal" },
                      { value: "cambio_muelle", label: "Cambio de Muelle" },
                    ]}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                {createDraft.movementType === "intraterminal" ? (
                  <>
                    <label>
                      <span className="mb-2 block text-sm font-semibold text-blue-900">Terminal Origen *</span>
                      <FriendlySelect
                        value={createDraft.terminal}
                        onChange={(nextValue) =>
                          setCreateDraft((prev) => ({
                            ...prev,
                            terminal: nextValue,
                          }))
                        }
                        options={[
                          { value: "", label: "Seleccionar terminal" },
                          ...bargeTerminalOptions.map((terminal) => ({ value: terminal, label: terminal })),
                        ]}
                        className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-sm font-semibold text-blue-900">Terminal Destino *</span>
                      <FriendlySelect
                        value={createDraft.terminalTo}
                        onChange={(nextValue) =>
                          setCreateDraft((prev) => ({
                            ...prev,
                            terminalTo: nextValue,
                          }))
                        }
                        options={[
                          { value: "", label: "Seleccionar terminal" },
                          ...bargeTerminalOptions.map((terminal) => ({ value: terminal, label: terminal })),
                        ]}
                        className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                      />
                    </label>
                  </>
                ) : null}

                {createDraft.movementType === "cambio_muelle" ? (
                  <label className="md:col-span-2">
                    <span className="mb-2 block text-sm font-semibold text-blue-900">Terminal *</span>
                    <FriendlySelect
                      value={createDraft.terminal}
                      onChange={(nextValue) =>
                        setCreateDraft((prev) => ({
                          ...prev,
                          terminal: nextValue,
                        }))
                      }
                      options={[
                        { value: "", label: "Seleccionar terminal" },
                        ...bargeTerminalOptions.map((terminal) => ({ value: terminal, label: terminal })),
                      ]}
                      className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                    />
                  </label>
                ) : null}

                <label>
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Fecha *</span>
                  <PickerInput
                    type="date"
                    value={createDraft.scheduledDate}
                    onChange={(value) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        scheduledDate: value,
                        tug:
                          prev.tugMode === "auto"
                            ? resolveBargeTugByShift(value || format(new Date(), "yyyy-MM-dd"), prev.scheduledTime || "08:00")
                            : prev.tug,
                      }))
                    }
                    className="border-[#a9c6f8] px-3 py-2.5"
                    buttonClassName="text-[#2f66dd] hover:bg-[#e7efff]"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Hora de Inicio *</span>
                  <PickerInput
                    type="time"
                    step={300}
                    value={createDraft.scheduledTime}
                    onChange={(value) =>
                      setCreateDraft((prev) => ({
                        ...prev,
                        scheduledTime: value,
                        tug:
                          prev.tugMode === "auto"
                            ? resolveBargeTugByShift(prev.scheduledDate || format(new Date(), "yyyy-MM-dd"), value || "08:00")
                            : prev.tug,
                      }))
                    }
                    className="border-[#a9c6f8] px-3 py-2.5"
                    buttonClassName="text-[#2f66dd] hover:bg-[#e7efff]"
                  />
                </label>

                <label className="md:col-span-2">
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Notas</span>
                  <textarea
                    value={createDraft.notes}
                    onChange={(event) => setCreateDraft((prev) => ({ ...prev, notes: event.target.value }))}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                    rows={4}
                    placeholder="Informacion adicional..."
                  />
                </label>
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <button
                data-enter-submit="true"
                onClick={() => void saveNewManeuver()}
                disabled={!canSaveCreate}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#2f66dd] to-[#2155c7] py-3 font-semibold text-white shadow-[0_6px_16px_rgba(47,102,221,0.35)] transition hover:from-[#2b5fcc] hover:to-[#1e4fb9] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Agregar Maniobra
              </button>
              <button
                onClick={closeCreateFormModal}
                className="flex-1 rounded-xl bg-[#d4d8de] py-3 font-semibold text-slate-900 transition hover:bg-[#c7ccd4]"
              >
                Cancelar
              </button>
            </div>

          </div>
        </div>
      ) : null}

      {isAdmin && showBulkEditModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeBulkModal}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-4 text-xl font-bold text-gray-800 sm:mb-6 sm:text-2xl">
              {bulkMode === "duplicate" ? "Duplicar" : "Editar"} {selectedIds.size} maniobra(s)
            </h2>

            <div className="space-y-4">
              {selectedBuqueOnly ? (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">Cambiar Terminal (opcional)</label>
                  <FriendlySelect
                    value={bulkTerminal}
                    onChange={setBulkTerminal}
                    options={[
                      { value: "", label: "Sin cambios" },
                      ...terminals.map((terminal) => ({ value: terminal, label: terminal })),
                    ]}
                    className="w-full rounded-xl border-2 border-gray-200 p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">Cambiar Fecha (opcional)</label>
                <PickerInput
                  type="date"
                  value={bulkDate}
                  onChange={setBulkDate}
                  className="border-gray-200"
                />
                {bulkDate ? (
                  <button
                    onClick={() => setBulkDate("")}
                    className="mt-1 text-xs text-red-600 transition hover:text-red-700"
                  >
                    Limpiar fecha
                  </button>
                ) : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">Cambiar Hora (opcional)</label>
                <PickerInput
                  type="time"
                  value={bulkTime}
                  onChange={setBulkTime}
                  className="border-gray-200"
                />
                {bulkTime ? (
                  <>
                    <p className="mt-1 text-xs text-gray-500">
                      Hora estimada de fin: {calculateEndTimeFromHHmm(bulkTime)}
                    </p>
                    <button
                      onClick={() => setBulkTime("")}
                      className="mt-1 text-xs text-red-600 transition hover:text-red-700"
                    >
                      Limpiar hora
                    </button>
                  </>
                ) : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">Cambiar Estado (opcional)</label>
                <FriendlySelect
                  value={bulkStatus}
                  onChange={(nextValue) => setBulkStatus(nextValue as "" | ManeuverStatus)}
                  options={[
                    { value: "", label: "Sin cambios" },
                    { value: "programada", label: "Programada" },
                    { value: "en_curso", label: "En curso" },
                    { value: "completada", label: "Completada" },
                  ]}
                  className="w-full rounded-xl border-2 border-gray-200 p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="border-t pt-4">
                <button
                  data-enter-submit="true"
                  onClick={() => void (bulkMode === "duplicate" ? applyBulkDuplicate() : applyBulkEdit())}
                  className={`w-full rounded-xl p-3 font-semibold text-white shadow-md transition hover:shadow-lg ${
                    bulkMode === "duplicate"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {bulkMode === "duplicate" ? "Crear Duplicados" : "Aplicar Cambios"}
                </button>
              </div>
            </div>

            <button
              onClick={closeBulkModal}
              className="mt-3 w-full rounded-xl bg-gray-200 p-3 font-semibold transition hover:bg-gray-300"
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : null}

      {isAdmin && editingItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeEditingModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white p-3 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between border-b-2 border-blue-100 pb-4">
              <h2 className="bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">
                {editingMode === "duplicate" ? "Duplicar Maniobra" : "Editar Maniobra"}
              </h2>
              <button onClick={closeEditingModal} className="rounded-lg p-2 transition hover:bg-blue-100">
                <X className="h-6 w-6 text-blue-600" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Remolcador *</span>
                <FriendlySelect
                  value={editingItem.tug}
                  onChange={(nextValue) =>
                    setEditingItem((prev) => (prev ? { ...prev, tug: nextValue as TugName } : prev))
                  }
                  options={requiredTugOptions}
                  className={`${tugInputSelectClass} border-2 border-blue-200 p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500`}
                />
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Agencia *</span>
                <input
                  type="text"
                  value={editingItem.agency}
                  onChange={(event) =>
                    setEditingItem((prev) => (prev ? { ...prev, agency: event.target.value } : prev))
                  }
                  className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Servicio</span>
                <input
                  type="text"
                  value={editingItem.service}
                  onChange={(event) =>
                    setEditingItem((prev) => (prev ? { ...prev, service: event.target.value } : prev))
                  }
                  className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Motonave *</span>
                <input
                  type="text"
                  value={editingItem.vesselName}
                  onChange={(event) =>
                    setEditingItem((prev) => (prev ? { ...prev, vesselName: event.target.value } : prev))
                  }
                  className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Terminal *</span>
                {editingItem.type === "movimiento_barcaza" ? (
                  <input
                    type="text"
                    value={editingItem.terminal ?? ""}
                    onChange={(event) =>
                      setEditingItem((prev) => (prev ? { ...prev, terminal: event.target.value } : prev))
                    }
                    className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                ) : (
                  <FriendlySelect
                    value={editingItem.terminal ?? ""}
                    onChange={(nextTerminal) => {
                      setEditingItem((prev) => {
                        if (!prev) {
                          return prev;
                        }

                        const datePart = format(new Date(prev.scheduledAt), "yyyy-MM-dd");
                        const timePart = format(new Date(prev.scheduledAt), "HH:mm");
                        return {
                          ...prev,
                          terminal: nextTerminal,
                          tug: resolveEditTugByShift(prev, datePart, timePart, nextTerminal),
                        };
                      });
                    }}
                    options={[
                      { value: "", label: "Seleccionar terminal" },
                      ...terminals.map((terminal) => ({ value: terminal, label: terminal })),
                    ]}
                    className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Fecha *</span>
                <PickerInput
                  type="date"
                  value={format(new Date(editingItem.scheduledAt), "yyyy-MM-dd")}
                  onChange={(value) => {
                    if (!value) {
                      return;
                    }

                    setEditingItem((prev) => {
                      if (!prev) {
                        return prev;
                      }

                      const currentTime = format(new Date(prev.scheduledAt), "HH:mm");
                      const nextScheduledAt = buildScheduledIso(value, currentTime);
                      const nextEstimatedEndAt = addHours(new Date(nextScheduledAt), 1).toISOString();

                      return {
                        ...prev,
                        scheduledAt: nextScheduledAt,
                        estimatedEndAt: nextEstimatedEndAt,
                        tug: resolveEditTugByShift(prev, value, currentTime, prev.terminal ?? ""),
                      };
                    });
                  }}
                  className="border-blue-200 p-3"
                  buttonClassName="text-blue-600 hover:bg-blue-100"
                />
              </label>

              <label>
                <span className="mb-2 block text-sm font-semibold text-blue-900">Hora *</span>
                <PickerInput
                  type="time"
                  step={300}
                  value={format(new Date(editingItem.scheduledAt), "HH:mm")}
                  onChange={(value) => {
                    if (!value) {
                      return;
                    }

                    setEditingItem((prev) => {
                      if (!prev) {
                        return prev;
                      }

                      const currentDate = format(new Date(prev.scheduledAt), "yyyy-MM-dd");
                      const nextScheduledAt = buildScheduledIso(currentDate, value);
                      const nextEstimatedEndAt = addHours(new Date(nextScheduledAt), 1).toISOString();

                      return {
                        ...prev,
                        scheduledAt: nextScheduledAt,
                        estimatedEndAt: nextEstimatedEndAt,
                        tug: resolveEditTugByShift(prev, currentDate, value, prev.terminal ?? ""),
                      };
                    });
                  }}
                  className="border-blue-200 p-3"
                  buttonClassName="text-blue-600 hover:bg-blue-100"
                />
              </label>

              <label className="md:col-span-2">
                <span className="mb-2 block text-sm font-semibold text-blue-900">Notas</span>
                <textarea
                  value={editingItem.notes ?? ""}
                  onChange={(event) =>
                    setEditingItem((prev) => (prev ? { ...prev, notes: event.target.value } : prev))
                  }
                  className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                />
              </label>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2 sm:flex sm:gap-3">
              <button
                data-enter-submit="true"
                onClick={() => void saveEditingDraft(editingItem)}
                className={`flex-1 transform rounded-xl py-3 font-semibold text-white shadow-md transition hover:scale-105 hover:shadow-lg ${
                  editingMode === "duplicate"
                    ? "bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800"
                    : "bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                }`}
              >
                {editingMode === "duplicate" ? "Crear Duplicado" : "Guardar Cambios"}
              </button>
              {editingMode === "edit" ? (
                <button
                  onClick={() => setEditingMode("duplicate")}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-600 to-green-700 py-3 font-semibold text-white shadow-md transition hover:scale-105 hover:from-green-700 hover:to-green-800 hover:shadow-lg"
                >
                  <Copy className="h-4 w-4" />
                  Duplicar
                </button>
              ) : null}
              <button
                onClick={closeEditingModal}
                className="flex-1 rounded-xl bg-gray-200 py-3 font-semibold transition hover:bg-gray-300"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {selectedDetail ? (
        <section
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-2 md:p-4"
          onClick={() => setSelectedDetail(null)}
        >
          <article
            className="w-full max-w-[430px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_48px_rgba(15,23,42,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="px-5 pb-4 pt-4 text-white" style={{ backgroundColor: tugColorMap[selectedDetail.tug] }}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <h3 className="truncate text-2xl font-extrabold uppercase leading-tight tracking-tight sm:text-3xl">
                  {selectedDetail.vesselName}
                </h3>
                <button
                  onClick={() => setSelectedDetail(null)}
                  className="rounded-md p-1 text-white/90 transition hover:bg-white/20"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
              <p className="text-lg font-semibold uppercase tracking-wide text-white/95 sm:text-xl">
                {maneuverTypeLabel[selectedDetail.type].toUpperCase()}
              </p>
            </header>

            <div className="space-y-4 px-5 py-4 text-slate-700">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 text-slate-600" />
                <div>
                  <p className="text-base font-semibold leading-tight text-slate-800 sm:text-xl">
                    {new Date(selectedDetail.scheduledAt).toLocaleDateString("es-ES", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                  <p className="mt-1 text-sm leading-none text-slate-500 sm:text-lg">
                    {getManeuverStartTime(selectedDetail)} - {getManeuverEndTime(selectedDetail)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ShipIcon className="h-5 w-5 flex-shrink-0 text-slate-600" />
                <p className="text-base font-semibold text-slate-700 sm:text-lg">
                  {selectedDetail.type === "movimiento_barcaza"
                    ? selectedDetail.terminalTo
                      ? `INTRATERMINAL: ${selectedDetail.terminal ?? ""} -> ${selectedDetail.terminalTo}`
                      : `CAMBIO DE MUELLE - ${selectedDetail.terminal ?? "N/A"}`
                    : selectedDetail.terminal ?? "N/A"}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tugColorMap[selectedDetail.tug] }} />
                <p className="text-lg font-semibold uppercase text-slate-700">{selectedDetail.tug}</p>
              </div>

              <div className="border-t border-slate-200 pt-3 text-base leading-tight text-slate-700">
                <p><span className="font-semibold">Agencia:</span> {selectedDetail.agency || "-"}</p>
                <p className="mt-1"><span className="font-semibold">Servicio:</span> {selectedDetail.service || "-"}</p>
                {selectedDetail.notes ? (
                  <p className="mt-2 text-sm text-slate-500">{selectedDetail.notes}</p>
                ) : null}
              </div>
            </div>

            <footer className="border-t border-slate-200 bg-slate-50 px-4 py-3">
              {isAdmin ? <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  onClick={() => {
                    setEditingMode("edit");
                    setEditingItem(selectedDetail);
                    setSelectedDetail(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-base font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  Editar
                </button>
                <button
                  onClick={() => {
                    setEditingMode("duplicate");
                    setEditingItem(selectedDetail);
                    setSelectedDetail(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-base font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  Duplicar
                </button>
                <button
                  onClick={() => void removeManeuver(selectedDetail.id)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e62d2d] py-2.5 text-base font-semibold text-white transition hover:bg-[#d82626]"
                >
                  Eliminar
                </button>
              </div> : (
                <button
                  onClick={() => setSelectedDetail(null)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-base font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Cerrar
                </button>
              )}
            </footer>
          </article>
        </section>
      ) : null}

      <TurnosModal
        isOpen={showShiftsModal}
        canEdit={isAdmin}
        shiftSettings={shiftSettings}
        currentTurnStartDate={currentTurnStartDate}
        currentSnapshot={shiftPreview.current}
        upcomingTurnSnapshots={upcomingTurnSnapshots}
        shiftEditMode={shiftEditMode}
        shiftDirty={shiftDirty}
        shiftSaveState={shiftSaveState}
        onChangeStartDate={(value) =>
          setShiftSettings((prev) => ({
            ...prev,
            startDate: value,
          }))
        }
        onToggleEdit={() => setShiftEditMode((prev) => !prev)}
        onChangeAssignment={(tug, zone) =>
          setShiftSettings((prev) => ({
            ...prev,
            assignments: {
              ...prev.assignments,
              [tug]: zone,
            },
          }))
        }
        onSave={() => void saveShiftSettings()}
        onCancelEdit={() => {
          setShiftSettings(persistedShiftSettings);
          setShiftSaveState("idle");
          setShiftEditMode(false);
        }}
        onClose={() => {
          setShiftSettings(persistedShiftSettings);
          setShiftSaveState("idle");
          setShiftEditMode(false);
          setShowShiftsModal(false);
        }}
      />

      {isAdmin ? <NavesModal
        isOpen={showShipsModal}
        shipName={shipName}
        shipAgency={shipAgency}
        shipType={shipType}
        shipLength={shipLength}
        shipTugCount={shipTugCount}
        shipError={shipError}
        savingShip={savingShip}
        ships={ships.filter((item) => !pendingShipDeleteIds.has(item.id))}
        onClose={() => setShowShipsModal(false)}
        onShipNameChange={setShipName}
        onShipAgencyChange={setShipAgency}
        onShipTypeChange={setShipType}
        onShipLengthChange={setShipLength}
        onShipTugCountChange={(value) => {
          setShipTugCount(value);
          setShipTugCountManual(true);
        }}
        onAddShip={() => void addShip()}
        onRemoveShip={(id) => void removeShip(id)}
      /> : null}

      {deletedShipsBatch ? (
        <UndoToast
          message={`${deletedShipsBatch.items.length} nave(s) eliminada(s)`}
          icon={<ShipIcon className="h-4 w-4 text-white" />}
          onUndo={() => void undoShipDelete()}
          onClose={() => setDeletedShipsBatch(null)}
          positionClassName="fixed bottom-4 right-4 z-50 w-[min(94vw,560px)] rounded-xl border border-slate-200 bg-slate-900/95 px-3 py-3 shadow-2xl backdrop-blur sm:bottom-6 sm:right-6 sm:px-4"
        />
      ) : null}

      {shipDeleteError ? (
        <section className="fixed bottom-24 right-4 z-50 w-[min(92vw,560px)] rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-2xl sm:right-6">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">{shipDeleteError}</p>
            <button
              onClick={() => setShipDeleteError(null)}
              className="rounded-md border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              Cerrar
            </button>
          </div>
        </section>
      ) : null}

      {isAdmin && showConsolidatedModal ? (
        <ModalShell title="Consolidados - Reportes" onClose={() => setShowConsolidatedModal(false)}>
          <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <p className="text-sm text-slate-600">Consolidados enviados por capitanes para aprobacion.</p>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <article className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold uppercase text-amber-700">Pendientes</p>
                <p className="text-xl font-bold text-amber-700 sm:text-2xl">{consolidatedStats.pending}</p>
              </article>
              <article className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-semibold uppercase text-emerald-700">Aprobados</p>
                <p className="text-xl font-bold text-emerald-700 sm:text-2xl">{consolidatedStats.approved}</p>
              </article>
              <article className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs font-semibold uppercase text-rose-700">Rechazados</p>
                <p className="text-xl font-bold text-rose-700 sm:text-2xl">{consolidatedStats.rejected}</p>
              </article>
            </div>

            <section className="space-y-2">
              {consolidatedReports.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-col gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {item.captainName} - {item.month}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.tug} | {item.totalManeuvers} maniobras | {item.totalHours} horas
                      </p>
                      <p className="text-xs text-slate-500">Estado: {consolidatedStatusLabel(item.status)}</p>
                      {item.notes ? <p className="text-xs text-slate-500">Nota: {item.notes}</p> : null}
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-200 p-2">
                      <p className="text-xs font-semibold uppercase text-slate-500">Materiales</p>
                      {(item.materials ?? []).map((material) => (
                        <div key={material.id} className="flex flex-col gap-2 rounded-lg bg-slate-50 p-2 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="text-sm font-medium text-slate-700">{material.name}</p>
                            <p className="text-xs text-slate-500">Estado: {consolidatedStatusLabel(material.status as ConsolidatedStatus)}</p>
                          </div>
                          {item.status === "pending" ? (
                            <div className="flex gap-2">
                              <button
                                onClick={() => void approveConsolidatedMaterial(item, material.id, material.name)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprobar Item
                              </button>
                              <button
                                onClick={() => void rejectConsolidatedMaterial(item, material.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Rechazar Item
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                      {!item.materials?.length ? <p className="text-xs text-slate-500">Sin materiales.</p> : null}
                    </div>

                    {item.status === "pending" ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => void updateConsolidatedStatus(item.id, "approved")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aprobar
                        </button>
                        <button
                          onClick={() => void updateConsolidatedStatus(item.id, "rejected", "Revisar horas o maniobras")}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Rechazar
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
              {!consolidatedReports.length ? (
                <p className="text-sm text-slate-500">Aun no hay consolidados enviados.</p>
              ) : null}
            </section>

            <div className="flex justify-end">
              <button
                onClick={() => void exportManeuversToExcel(rows)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <Download className="h-4 w-4" />
                Exportar Excel
              </button>
            </div>
          </div>
        </ModalShell>
      ) : null}
    </div>
  );
}

function ModalShell({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <section className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
      <article className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-3 text-sm shadow-2xl sm:p-5">
        <header className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg border border-slate-300 p-1.5">
            <X className="h-4 w-4" />
          </button>
        </header>
        {children}
      </article>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  datalist,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  datalist?: string[];
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase();

  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">{label}</span>
      <input
        list={datalist ? `${id}-list` : undefined}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      {datalist ? (
        <datalist id={`${id}-list`}>
          {datalist.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      ) : null}
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">{label}</span>
      <FriendlySelect
        value={value}
        onChange={onChange}
        options={options}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
    </label>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Clock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  Plus,
  Copy,
  Menu,
  Search,
  Ship as ShipIcon,
  Undo2,
  X,
} from "lucide-react";
import {
  addHours,
  addDays,
  format,
} from "date-fns";
import { Maneuver, ManeuverStatus, ManeuverType } from "@/src/domain/entities/Maneuver";
import { TugName, UserProfile } from "@/src/domain/entities/UserProfile";
import { FirestoreUserRepository } from "@/src/infrastructure/repositories/FirestoreUserRepository";
import { ShiftZone } from "@/src/shared/rotation";
import {
  getTugOptions,
  maneuverTypeLabel,
  tugColorMap,
  tugHeaderSelectClass,
  tugInputSelectClass,
} from "@/src/shared/constants";
import { formatEs } from "@/src/shared/date";
import { handleEnterToNextField } from "@/src/presentation/utils/handleEnterToNextField";
import { ConsolidatedButton } from "@/src/presentation/components/consolidated/ConsolidatedButton";
import { UndoToast } from "@/src/presentation/components/feedback/UndoToast";
import { AutocompleteInput } from "@/src/presentation/components/forms/AutocompleteInput";
import { FriendlySelect } from "@/src/presentation/components/forms/FriendlySelect";
import { PickerInput } from "@/src/presentation/components/forms/PickerInput";
import { AppHeader } from "@/src/presentation/components/AppHeader";
import { NavesModal } from "@/src/presentation/components/admin/NavesModal";
import { AdminCalendar } from "@/src/presentation/views/admin/components/AdminCalendar";
import { AdminFilters } from "@/src/presentation/views/admin/components/AdminFilters";
import { AdminShifts } from "@/src/presentation/views/admin/components/AdminShifts";
import { AdminNotifications } from "@/src/presentation/views/admin/components/AdminNotifications";
import { MaterialRequestsSection } from "@/src/presentation/views/admin/components/MaterialRequestsSection";
import { useAdminManeuvers } from "@/src/presentation/views/admin/hooks/useAdminManeuvers";
import { useAdminManeuverActions } from "@/src/presentation/views/admin/hooks/useAdminManeuverActions";
import { useAdminDeletionActions } from "@/src/presentation/views/admin/hooks/useAdminDeletionActions";
import { useAdminNotifications } from "@/src/presentation/views/admin/hooks/useAdminNotifications";
import { useAdminDraft } from "@/src/presentation/views/admin/hooks/useAdminDraft";
import { useAdminSelection } from "@/src/presentation/views/admin/hooks/useAdminSelection";
import { useAdminShifts } from "@/src/presentation/views/admin/hooks/useAdminShifts";
import { useAdminShips } from "@/src/presentation/views/admin/hooks/useAdminShips";
import { useAdminViewState } from "@/src/presentation/views/admin/hooks/useAdminViewState";
import { useTugAssignment } from "@/src/presentation/views/admin/hooks/useTugAssignment";
import {
  ADMIN_VIEW_MODE_OPTIONS_DESKTOP,
  ADMIN_VIEW_MODE_OPTIONS_MOBILE,
  bargeNames,
  bargeTerminalOptions,
  calculateEndTimeFromHHmm,
  DeletedBatch,
  DIAS_SEMANA,
  getManeuverDateYmd,
  getManeuverEndTime,
  getManeuverStart,
  getManeuverStartTime,
  groupManeuversByDay,
  MESES,
  obtenerNombreDia,
  parseYMD,
  renderLocationForManeuver,
  terminals,
  toYMD,
} from "@/src/presentation/views/admin/adminViewSupport";

const userRepository = new FirestoreUserRepository();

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

  function openConsolidatedModal() {
    setShowConsolidatedModal(true);
  }

  const isAdmin = currentUser.role === "admin";
  const canManageMaterialRequests =
    isAdmin || currentUser.role === "oficina" || currentUser.role === "OfficeGPCTugs";
  const canAccessMaterialRequests =
    canManageMaterialRequests || currentUser.role === "capitan" || currentUser.role === "operario";
  const {
    maneuvers,
    create: createManeuver,
    update: updateManeuver,
    remove: deleteManeuverRecord,
    restore: restoreManeuver,
  } = useAdminManeuvers();
  const { notify: sendCaptainNotification } = useAdminNotifications();
  const [captains, setCaptains] = useState<UserProfile[]>([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(new Set());
  const [deletedBatch, setDeletedBatch] = useState<DeletedBatch | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<Maneuver | null>(null);
  const {
    editingItem,
    setEditingItem,
    editingMode,
    setEditingMode,
    showCreateTypeModal,
    setShowCreateTypeModal,
    showCreateFormModal,
    createDraft,
    setCreateDraft,
    showVesselDropdown,
    setShowVesselDropdown,
    showBulkEditModal,
    bulkMode,
    bulkTerminal,
    setBulkTerminal,
    bulkDate,
    setBulkDate,
    bulkTime,
    setBulkTime,
    bulkStatus,
    setBulkStatus,
    canSaveCreate,
    setModeAndSuggest,
    closeCreateTypeModal,
    closeCreateFormModal,
    closeEditingModal,
    closeBulkModal,
    openBulkModal,
  } = useAdminDraft();

  const {
    showShiftsModal,
    shiftSettings,
    shiftSaveState,
    shiftEditMode,
    currentTurnStartDate,
    shiftPreview,
    upcomingTurnSnapshots,
    shiftDirty,
    openShiftsModal,
    closeShiftsModal,
    toggleShiftEdit,
    cancelShiftEdit,
    changeShiftStartDate,
    changeShiftAssignment,
    saveShiftSettings,
  } = useAdminShifts();

  const [showConsolidatedModal, setShowConsolidatedModal] = useState(false);
  const {
    showShipsModal,
    openShipsModal,
    closeShipsModal,
    ships,
    visibleShips,
    deletedShipsBatch,
    clearDeletedShipsBatch,
    shipDeleteError,
    clearShipDeleteError,
    shipName,
    setShipName,
    shipAgency,
    setShipAgency,
    shipType,
    setShipType,
    shipLength,
    setShipLength,
    shipTugCount,
    onShipTugCountChange,
    shipError,
    savingShip,
    addShip,
    removeShip,
    undoShipDelete,
  } = useAdminShips(currentUser.uid);

  const {
    viewMode,
    setViewMode,
    calendarDate,
    setCalendarDate,
    searchTerm,
    setSearchTerm,
    selectedTug,
    setSelectedTug,
    showMobileMenu,
    setShowMobileMenu,
    tugFilterOptions,
    filteredManeuvers,
    rows,
    dateLabel,
    viewTitle,
    moveDate,
  } = useAdminViewState({ maneuvers, pendingDeleteIds });

  const {
    selectedIds,
    setSelectedIds,
    toggleSelection,
    toggleSelectionInvert,
    toggleSelectManeuver,
    startLongPressSelection,
    stopLongPressSelection,
    touchSelectMode,
    setTouchSelectMode,
  } = useAdminSelection({
    maneuvers,
    isAdmin,
    onOpenDetail: setSelectedDetail,
  });

  useEffect(() => {
    const unsubCaptains = isAdmin
      ? userRepository.subscribeByRole("capitan", setCaptains)
      : () => undefined;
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

  const {
    resolveTugsForManeuver,
    resolveBargeTugByShift,
    calculateShiftRotation,
    resolveEditTugByShift,
    resolveTugForManeuverByShift,
    buildScheduledIso,
  } = useTugAssignment(shiftSettings);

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

  const {
    saveNewManeuver,
    saveEditingDraft,
    applyBulkDuplicate,
    applyBulkEdit,
  } = useAdminManeuverActions({
    currentUserUid: currentUser.uid,
    captains,
    maneuvers,
    selectedIds,
    createDraft,
    editingMode,
    bulkTerminal,
    bulkDate,
    bulkTime,
    bulkStatus,
    createManeuver,
    updateManeuver,
    sendCaptainNotification,
    resolveBargeTugByShift,
    resolveTugsForManeuver,
    resolveTugForManeuverByShift,
    closeCreateFormModal,
    closeEditingModal,
    closeBulkModal,
    setSelectedIds,
    setDeleteError,
    ships,
  });

  const { removeManeuver, bulkDelete, undoDelete } = useAdminDeletionActions({
    maneuvers,
    selectedIds,
    deletedBatch,
    deleteManeuverRecord,
    restoreManeuver,
    setDeletedBatch,
    setDeleteError,
    setPendingDeleteIds,
    setSelectedIds,
    setSelectedDetail,
  });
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
      return {
        ...prev,
        agency: prev.agency || latest.agency || prev.agency,
        // No autocompletar servicio ni terminal ni tug
      };
    });

    updateTugCountFromShip(vesselName);
  }

  function getDayManeuvers(date: Date): Maneuver[] {
    const dateStr = toYMD(date);

    return filteredManeuvers
      .filter((item) => getManeuverDateYmd(item) === dateStr)
      .sort((a, b) => getManeuverStart(a).getTime() - getManeuverStart(b).getTime());
  }

  return (
    <div onKeyDownCapture={handleEnterToNextField} className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto pb-2">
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
                onClick={openShiftsModal}
                className={getHeaderActionButtonClass(showShiftsModal)}
              >
                <CalendarDays className="h-4 w-4" />
                Turnos
              </button>
              {canAccessMaterialRequests ? (
                <ConsolidatedButton
                  onClick={openConsolidatedModal}
                  className={getHeaderActionButtonClass(showConsolidatedModal)}
                />
              ) : null}
              {isAdmin ? (
                <button
                  onClick={openShipsModal}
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
        <>
          {showMobileMenu ? (
            <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg shadow-slate-300/60 lg:hidden">
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    openShiftsModal();
                    setShowMobileMenu(false);
                  }}
                  className={getHeaderActionButtonClass(showShiftsModal, true)}
                >
                  <CalendarDays className="h-4 w-4" />
                  Turnos
                </button>
                {canAccessMaterialRequests ? (
                  <ConsolidatedButton
                    onClick={() => {
                      openConsolidatedModal();
                      setShowMobileMenu(false);
                    }}
                    className={getHeaderActionButtonClass(showConsolidatedModal, true)}
                  />
                ) : null}
                {isAdmin ? (
                  <button
                    onClick={() => {
                      openShipsModal();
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
                  options={tugFilterOptions.map(opt => ({ value: String(opt.value), label: String(opt.label) }))
                  }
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
            </div>
          ) : null}
        </>
      </AppHeader>
      <section className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6 lg:block">
        <AdminFilters
          searchTerm={searchTerm}
          selectedTug={selectedTug}
          results={rows.length}
          tugOptions={tugFilterOptions}
          tugSelectClassName={tugHeaderSelectClass}
          onSearchTermChange={setSearchTerm}
          onSelectedTugChange={(value) => setSelectedTug(value as string | "all")}
        />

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
          <AdminCalendar
            viewMode={viewMode}
            calendarDate={calendarDate}
            getDayManeuvers={getDayManeuvers}
            onOpenDay={(day) => {
              setCalendarDate(day);
              setViewMode("day");
            }}
            onSelectManeuver={toggleSelectManeuver}
            onLongPressSelect={toggleSelectionInvert}
          >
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
                      // No dividir tug, ya que cada maniobra debe tener solo un remolcador
                      const tug = item.tug;
                      return (
                        <div
                          key={`${viewMode}-${date}-${item.id}-${index}-${tug}`}
                          className={`select-none cursor-pointer rounded-lg p-2 text-white shadow-md transition-all duration-200 hover:scale-[1.01] hover:shadow-lg sm:rounded-xl sm:p-4 ${
                            selectedIds.has(item.id) ? "scale-[1.01] ring-4 ring-blue-400" : ""
                          }`}
                          style={{
                            backgroundColor: tugColorMap[tug as keyof typeof tugColorMap] || "#888888",
                            WebkitUserSelect: "none",
                            WebkitTouchCallout: "none",
                          }}
                          onClick={(event) => {
                            if (touchSelectMode) {
                              toggleSelectManeuver(item.id, event);
                              return;
                            }
                            if (event.ctrlKey || event.metaKey) {
                              toggleSelectManeuver(item.id, event);
                            } else {
                              setSelectedDetail({ ...item, tug: tug as TugName });
                            }
                          }}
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
                                  {tug}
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
          </AdminCalendar>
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
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 hover:bg-blue-100 hover:text-blue-800"
              >
                Editar Seleccion
              </button>
              <button
                onClick={() => openBulkModal("duplicate")}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 hover:bg-blue-100 hover:text-blue-800"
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

      <AdminNotifications
        deletedManeuversCount={deletedBatch?.items.length ?? 0}
        hasDeletedBatch={Boolean(deletedBatch)}
        deleteError={deleteError}
        onUndoDelete={() => void undoDelete()}
        onCloseDeletedToast={() => setDeletedBatch(null)}
        onCloseDeleteError={() => setDeleteError(null)}
      />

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
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Agencia *</span>
                  <input
                    type="text"
                    value={createDraft.agency || ""}
                    onChange={e => setCreateDraft(prev => ({ ...prev, agency: e.target.value }))}
                    placeholder="Agencia"
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Servicio</span>
                  <input
                    type="text"
                    value={createDraft.service || ""}
                    onChange={e => setCreateDraft(prev => ({ ...prev, service: e.target.value }))}
                    placeholder="Servicio"
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                </label>

                <label>
                  <span className="mb-2 block text-sm font-semibold text-[#1d4db8]">Remolcador</span>
                  <FriendlySelect
                    value={createDraft.tug || ""}
                    onChange={nextValue => setCreateDraft(prev => ({ ...prev, tug: nextValue as TugName, tugMode: "manual" }))}
                    options={getTugOptions(undefined, { includePlaceholderOption: true })}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                  <p className="mt-1 text-xs text-[#2f66dd]">Se sugiere automáticamente, pero puedes cambiarlo.</p>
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
                      ...["SPRC", ...terminals.filter(t => t !== "SPRC")].map((terminal) => ({ value: terminal, label: terminal }))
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
                  <span className="mb-2 block text-sm font-semibold text-blue-900">Remolcador</span>
                  <FriendlySelect
                    value={createDraft.tug || ""}
                    onChange={nextValue => setCreateDraft(prev => ({ ...prev, tug: nextValue as TugName, tugMode: "manual" }))}
                    options={getTugOptions(undefined, { includePlaceholderOption: true })}
                    className="w-full rounded-xl border border-[#a9c6f8] bg-white px-3 py-2.5 text-sm text-slate-800 transition focus:border-[#2f66dd] focus:outline-none focus:ring-2 focus:ring-[#2f66dd]/20"
                  />
                  <p className="mt-1 text-xs text-[#2f66dd]">Se sugiere automáticamente, pero puedes cambiarlo.</p>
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
              {/* selectedBuqueOnly block removed (undefined) */}



              {/* Prellenado y sugerencia de remolcadores para selección múltiple */}
              {selectedIds.size > 0 && (() => {
                const selected = maneuvers.filter((item) => selectedIds.has(item.id));
                if (selected.length > 0) {
                  const first = selected[0];
                  // Solo mostrar Terminal, Fecha y Hora para edición múltiple
                  return (
                    <div className="mb-2 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <label>
                        <span className="mb-2 block text-sm font-semibold text-blue-900">Terminal *</span>
                        <FriendlySelect
                          value={bulkTerminal || first.terminal || ""}
                          onChange={setBulkTerminal}
                          options={[
                            { value: "", label: "Seleccionar terminal" },
                            ...terminals.map((terminal) => ({ value: terminal, label: terminal })),
                          ]}
                          className="w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </label>
                      <label>
                        <span className="mb-2 block text-sm font-semibold text-blue-900">Fecha *</span>
                        <PickerInput
                          type="date"
                          value={bulkDate || format(new Date(first.scheduledAt), "yyyy-MM-dd")}
                          onChange={setBulkDate}
                          className="border-blue-200 p-3"
                          buttonClassName="text-blue-600 hover:bg-blue-100"
                        />
                      </label>
                      <label>
                        <span className="mb-2 block text-sm font-semibold text-blue-900">Hora *</span>
                        <PickerInput
                          type="time"
                          value={bulkTime || format(new Date(first.scheduledAt), "HH:mm")}
                          onChange={setBulkTime}
                          className="border-blue-200 p-3"
                          buttonClassName="text-blue-600 hover:bg-blue-100"
                        />
                      </label>
                    </div>
                  );
                }
                return null;
              })()}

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
              {/* Removed FriendlySelect for editingItem.tug due to missing options */}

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

      <AdminShifts
        isOpen={showShiftsModal}
        canEdit={isAdmin}
        shiftSettings={shiftSettings}
        currentTurnStartDate={currentTurnStartDate}
        currentSnapshot={shiftPreview.current}
        upcomingTurnSnapshots={upcomingTurnSnapshots}
        shiftEditMode={shiftEditMode}
        shiftDirty={shiftDirty}
        shiftSaveState={shiftSaveState}
        onChangeStartDate={changeShiftStartDate}
        onToggleEdit={toggleShiftEdit}
        onChangeAssignment={(tug, zone) => changeShiftAssignment(tug, zone as ShiftZone)}
        onSave={() => void saveShiftSettings()}
        onCancelEdit={cancelShiftEdit}
        onClose={closeShiftsModal}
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
        ships={visibleShips}
        onClose={closeShipsModal}
        onShipNameChange={setShipName}
        onShipAgencyChange={setShipAgency}
        onShipTypeChange={setShipType}
        onShipLengthChange={setShipLength}
        onShipTugCountChange={onShipTugCountChange}
        onAddShip={() => void addShip()}
        onRemoveShip={(id) => void removeShip(id)}
      /> : null}

      {deletedShipsBatch ? (
        <UndoToast
          message={`${deletedShipsBatch.items.length} nave(s) eliminada(s)`}
          icon={<ShipIcon className="h-4 w-4 text-white" />}
          onUndo={() => void undoShipDelete()}
          onClose={clearDeletedShipsBatch}
          positionClassName="fixed bottom-4 right-4 z-50 w-[min(94vw,560px)] rounded-xl border border-slate-200 bg-slate-900/95 px-3 py-3 shadow-2xl backdrop-blur sm:bottom-6 sm:right-6 sm:px-4"
        />
      ) : null}

      {shipDeleteError ? (
        <section className="fixed bottom-24 right-4 z-50 w-[min(92vw,560px)] rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-2xl sm:right-6">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">{shipDeleteError}</p>
            <button
              onClick={clearShipDeleteError}
              className="rounded-md border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              Cerrar
            </button>
          </div>
        </section>
      ) : null}

      {showConsolidatedModal && canAccessMaterialRequests ? (
        <ModalShell
          title="Consolidado de requisiciones"
          onClose={() => setShowConsolidatedModal(false)}
        >
          <MaterialRequestsSection currentUser={currentUser} showTitle={false} />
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
    <section className="fixed inset-0 z-50 bg-slate-950/55 p-0">
      <article className="h-full w-full overflow-y-auto bg-white p-3 text-sm shadow-2xl sm:p-5">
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

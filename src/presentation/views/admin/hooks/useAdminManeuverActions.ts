"use client";

import { Dispatch, SetStateAction, useCallback } from "react";
import { format } from "date-fns";
import { Maneuver, ManeuverStatus, ManeuverType } from "@/src/domain/entities/Maneuver";
import { TugName, UserProfile } from "@/src/domain/entities/UserProfile";
import { ManeuverDraft } from "@/src/presentation/views/admin/adminViewSupport";

type EditMode = "edit" | "duplicate";

type Args = {
  currentUserUid: string;
  captains: UserProfile[];
  maneuvers: Maneuver[];
  selectedIds: Set<string>;
  createDraft: ManeuverDraft;
  editingMode: EditMode;
  bulkTerminal: string;
  bulkDate: string;
  bulkTime: string;
  bulkStatus: "" | ManeuverStatus;
  createManeuver: (payload: Omit<Maneuver, "id">) => Promise<void>;
  updateManeuver: (id: string, patch: Partial<Maneuver>) => Promise<void>;
  sendCaptainNotification: (uid: string, message: string) => Promise<void>;
  resolveBargeTugByShift: (dateStr: string, timeStr: string) => TugName;
  resolveTugsForManeuver: (
    dateStr: string,
    timeStr: string,
    terminal: string,
    tugCount: number
  ) => TugName[];
  resolveTugForManeuverByShift: (
    item: Maneuver,
    overrides?: { dateStr?: string; timeStr?: string; terminal?: string }
  ) => TugName;
  closeCreateFormModal: () => void;
  closeEditingModal: () => void;
  closeBulkModal: () => void;
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>;
  setDeleteError: Dispatch<SetStateAction<string | null>>;
  ships: Array<{ name: string; tugCount: number }>; // <-- AGREGADO
};

export function useAdminManeuverActions({
  currentUserUid,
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
  ships, // <-- AGREGADO
}: Args) {
  const saveNewManeuver = useCallback(async (): Promise<void> => {
    const isBarge = createDraft.mode === "barcaza";
    const resolvedAgency = isBarge ? createDraft.agency.trim() || "BARCAZA" : createDraft.agency.trim();
    const resolvedService = isBarge ? createDraft.service.trim() || "-" : createDraft.service.trim();
    const resolvedTerminal = isBarge
      ? createDraft.terminal
      : createDraft.terminal || createDraft.terminalTo;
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
    // Generate a groupId if more than one tug (grouped maneuvers)
    const groupId = resolvedTugs.length > 1 ? `${createDraft.vesselName.trim().toLowerCase()}-${start.getTime()}` : undefined;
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
      createdBy: currentUserUid,
      createdAt: nowIso,
      updatedAt: nowIso,
      notes: createDraft.notes,
      terminal: resolvedTerminal,
      terminalTo: resolvedTerminalTo,
      estimatedEndAt: end.toISOString(),
      groupId,
    }));

    await Promise.all(payloads.map((payload) => createManeuver(payload)));
    if (createDraft.captainUid) {
      await sendCaptainNotification(
        createDraft.captainUid,
        `Nueva maniobra asignada: ${createDraft.vesselName}`
      );
    }

    closeCreateFormModal();
  }, [
    captains,
    closeCreateFormModal,
    createDraft,
    createManeuver,
    currentUserUid,
    resolveBargeTugByShift,
    resolveTugsForManeuver,
    sendCaptainNotification,
  ]);

  // Edit: if item has groupId, update all maneuvers in group
  const saveEdit = useCallback(
    async (item: Maneuver): Promise<void> => {
      if (item.groupId) {
        // Find all maneuvers in the group
        const groupManeuvers = maneuvers.filter(m => m.groupId === item.groupId);
        // Determine tugCount from group size
        const tugCount = groupManeuvers.length;
        // Use current date/time/terminal from edited item
        const date = new Date(item.scheduledAt);
        const dateStr = format(date, "yyyy-MM-dd");
        const timeStr = format(date, "HH:mm");
        const tugs = resolveTugsForManeuver(dateStr, timeStr, item.terminal ?? "", tugCount);
        await Promise.all(
          groupManeuvers.map((m, idx) =>
            updateManeuver(m.id, {
              tug: tugs[idx] || tugs[0],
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
            })
          )
        );
      } else {
        // For single maneuvers, autoassign tug
        const date = new Date(item.scheduledAt);
        const dateStr = format(date, "yyyy-MM-dd");
        const timeStr = format(date, "HH:mm");
        const tug = resolveTugForManeuverByShift(item, {
          dateStr,
          timeStr,
          terminal: item.terminal ?? "",
        });
        await updateManeuver(item.id, {
          tug,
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
    },
    [updateManeuver, maneuvers, resolveTugsForManeuver, resolveTugForManeuverByShift]
  );

  const saveEditingDraft = useCallback(
    async (item: Maneuver): Promise<void> => {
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
          createdBy: currentUserUid,
        };
        await createManeuver(copy);
        closeEditingModal();
        return;
      }

      await saveEdit(nextItem);
      closeEditingModal();
    },
    [
      closeEditingModal,
      createManeuver,
      currentUserUid,
      editingMode,
      resolveTugForManeuverByShift,
      saveEdit,
    ]
  );

  const applyBulkDuplicate = useCallback(async () => {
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
            createdBy: currentUserUid,
          };
          return createManeuver(copy);
        })
      );

      setSelectedIds(new Set());
      closeBulkModal();
    } catch (error) {
      console.error("Error duplicando maniobras", error);
      const message = error instanceof Error ? error.message : "Error desconocido";
      setDeleteError(`No se pudieron duplicar ${selected.length} maniobras. ${message}`);
    }
  }, [
    bulkDate,
    bulkStatus,
    bulkTerminal,
    bulkTime,
    closeBulkModal,
    createManeuver,
    currentUserUid,
    maneuvers,
    resolveTugForManeuverByShift,
    selectedIds,
    setDeleteError,
    setSelectedIds,
  ]);

  const applyBulkEdit = useCallback(async () => {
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

        // Lógica de asignación de remolcadores
        if (bulkTerminal || bulkDate || bulkTime) {
          let tugCount = 1;
          if (item.vesselName && ships) {
            const matchedShip = ships.find((ship) => ship.name.trim().toLowerCase() === item.vesselName.trim().toLowerCase());
            if (matchedShip && matchedShip.tugCount) {
              tugCount = Math.min(3, Math.max(1, matchedShip.tugCount));
            }
          }

          if (selected.length > 0) {
            const allTugCounts = selected.map(m => {
              if (m.vesselName && ships) {
                const ms = ships.find((ship) => ship.name.trim().toLowerCase() === m.vesselName.trim().toLowerCase());
                if (ms && ms.tugCount) return Math.min(3, Math.max(1, ms.tugCount));
              }
              return 1;
            });
            if (allTugCounts.every(tc => tc === allTugCounts[0])) {
              tugCount = allTugCounts[0];
            }
          }

          if ((tugCount === 2 || tugCount === 3) && item.groupId) {
            // For grouped maneuvers, update each with the correct tug
            const groupManeuvers = selected.filter(m => m.groupId === item.groupId);
            const tugs = resolveTugsForManeuver(datePart, timePart, nextTerminal, tugCount);
            groupManeuvers.forEach((m, idx) => {
              const tug = tugs[idx] || tugs[0];
              updateManeuver(m.id, {
                ...patch,
                tug,
                terminal: nextTerminal,
                scheduledAt: patch.scheduledAt,
              });
            });
            return null; // Already handled
          } else {
            patch.tug = resolveTugForManeuverByShift(item, {
              dateStr: datePart,
              timeStr: timePart,
              terminal: nextTerminal,
            });
          }
        }

        return updateManeuver(item.id, patch);
      })
    );

    closeBulkModal();
    setSelectedIds(new Set());
  }, [
    bulkDate,
    bulkStatus,
    bulkTerminal,
    bulkTime,
    closeBulkModal,
    maneuvers,
    resolveTugForManeuverByShift,
    resolveTugsForManeuver,
    selectedIds,
    setSelectedIds,
    ships, // <-- AGREGADO
    updateManeuver,
  ]);

  return {
    saveNewManeuver,
    saveEditingDraft,
    applyBulkDuplicate,
    applyBulkEdit,
  };
}

"use client";

import { useMemo, useState } from "react";
import { Maneuver, ManeuverStatus } from "@/src/domain/entities/Maneuver";
import {
  CreateMode,
  defaultDraft,
  ManeuverDraft,
  resetCreateDraft,
} from "@/src/presentation/views/admin/adminViewSupport";

export function useAdminDraft() {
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

  function closeEditingModal() {
    setEditingItem(null);
    setEditingMode("edit");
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

  return {
    editingItem,
    setEditingItem,
    editingMode,
    setEditingMode,
    showCreateTypeModal,
    setShowCreateTypeModal,
    showCreateFormModal,
    setShowCreateFormModal,
    createDraft,
    setCreateDraft,
    showVesselDropdown,
    setShowVesselDropdown,
    showBulkEditModal,
    setShowBulkEditModal,
    bulkMode,
    setBulkMode,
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
  };
}

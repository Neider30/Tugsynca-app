"use client";

import { ShiftSettings, RotationSnapshot, ShiftZone } from "@/src/shared/rotation";
import { TugName } from "@/src/domain/entities/UserProfile";
import { TurnosModal } from "@/src/presentation/components/admin/TurnosModal";

type ShiftSaveState = "idle" | "saving" | "success";

interface AdminShiftsProps {
  isOpen: boolean;
  canEdit: boolean;
  shiftSettings: ShiftSettings;
  currentTurnStartDate: Date;
  currentSnapshot: RotationSnapshot;
  upcomingTurnSnapshots: Array<{ turnNumber: number; snapshot: RotationSnapshot }>;
  shiftEditMode: boolean;
  shiftDirty: boolean;
  shiftSaveState: ShiftSaveState;
  onChangeStartDate: (value: string) => void;
  onToggleEdit: () => void;
  onChangeAssignment: (tug: TugName, zone: ShiftZone) => void;
  onSave: () => void;
  onCancelEdit: () => void;
  onClose: () => void;
}

export function AdminShifts(props: AdminShiftsProps) {
  return <TurnosModal {...props} />;
}

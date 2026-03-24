"use client";

import { useEffect, useMemo, useState } from "react";
import { Ship, ShipType } from "@/src/domain/entities/Ship";
import { FirestoreShipRepository } from "@/src/infrastructure/repositories/FirestoreShipRepository";
import { calculateRequiredTugs } from "@/src/presentation/views/admin/adminViewSupport";

const shipRepository = new FirestoreShipRepository();

export function useAdminShips(currentUserUid: string) {
  const [showShipsModal, setShowShipsModal] = useState(false);
  const [ships, setShips] = useState<Ship[]>([]);
  const [pendingShipDeleteIds, setPendingShipDeleteIds] = useState<Set<string>>(new Set());
  const [deletedShipsBatch, setDeletedShipsBatch] = useState<{
    items: Ship[];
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

  useEffect(() => {
    const unsubscribe = shipRepository.subscribeAll(setShips);
    return () => unsubscribe();
  }, []);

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
    if (!shipDeleteError) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setShipDeleteError(null);
    }, 6000);

    return () => window.clearTimeout(timeout);
  }, [shipDeleteError]);

  const parsedShipLength = Number(shipLength);
  const shipLengthIsValid = Number.isFinite(parsedShipLength) && parsedShipLength > 0;
  const requiredTugCount = useMemo(() => {
    return calculateRequiredTugs(shipType, shipLengthIsValid ? parsedShipLength : 0);
  }, [parsedShipLength, shipLengthIsValid, shipType]);

  useEffect(() => {
    if (!shipTugCountManual) {
      setShipTugCount(requiredTugCount);
    }
  }, [requiredTugCount, shipTugCountManual]);

  const visibleShips = useMemo(() => {
    return ships.filter((item) => !pendingShipDeleteIds.has(item.id));
  }, [pendingShipDeleteIds, ships]);

  function openShipsModal() {
    setShowShipsModal(true);
  }

  function closeShipsModal() {
    setShowShipsModal(false);
  }

  function onShipTugCountChange(value: number) {
    setShipTugCount(value);
    setShipTugCountManual(true);
  }

  function clearShipDeleteError() {
    setShipDeleteError(null);
  }

  function clearDeletedShipsBatch() {
    setDeletedShipsBatch(null);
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
        createdBy: currentUserUid,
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

  return {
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
  };
}

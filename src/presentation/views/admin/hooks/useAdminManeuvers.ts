"use client";

import { useEffect, useMemo, useState } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { createManeuverUseCase } from "@/src/application/use-cases/createManeuver";
import { updateManeuverUseCase } from "@/src/application/use-cases/updateManeuver";
import { FirestoreManeuverRepository } from "@/src/infrastructure/repositories/FirestoreManeuverRepository";

const maneuverRepository = new FirestoreManeuverRepository();

export function useAdminManeuvers() {
  const [maneuvers, setManeuvers] = useState<Maneuver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = maneuverRepository.subscribeAll((items) => {
      setManeuvers(items);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const actions = useMemo(
    () => ({
      create: async (payload: Omit<Maneuver, "id">) => {
        setError(null);
        await createManeuverUseCase(maneuverRepository, payload);
      },
      update: async (id: string, patch: Partial<Maneuver>) => {
        setError(null);
        await updateManeuverUseCase(maneuverRepository, id, patch);
      },
      remove: async (id: string) => {
        setError(null);
        await maneuverRepository.remove(id);
      },
      restore: async (payload: Omit<Maneuver, "id">) => {
        setError(null);
        await createManeuverUseCase(maneuverRepository, payload);
      },
    }),
    []
  );

  return {
    maneuvers,
    loading,
    error,
    ...actions,
  };
}

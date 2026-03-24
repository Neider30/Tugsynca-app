"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, addMonths, addWeeks, isSameDay, isWithinInterval, startOfMonth, startOfWeek } from "date-fns";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { getTugOptions, normalizeTugName } from "@/src/shared/constants";
import { formatEs } from "@/src/shared/date";
import { AdminViewMode } from "@/src/presentation/views/admin/adminViewSupport";

interface UseAdminViewStateParams {
  maneuvers: Maneuver[];
  pendingDeleteIds: Set<string>;
}

export function useAdminViewState({ maneuvers, pendingDeleteIds }: UseAdminViewStateParams) {
  const [viewMode, setViewMode] = useState<AdminViewMode>("general");
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTug, setSelectedTug] = useState<string | "all">("all");
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  useEffect(() => {
    setSearchTerm("");
    setShowMobileMenu(false);
  }, [viewMode]);

  const tugFilterOptions = useMemo(
    () => getTugOptions(maneuvers.map((item) => item.tug), { includeAllOption: true }),
    [maneuvers]
  );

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

  return {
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
  };
}

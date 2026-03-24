"use client";

import type { MouseEvent, ReactNode } from "react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { MonthCalendar, WeekCalendar } from "@/src/presentation/views/admin/AdminCalendars";
import { AdminViewMode } from "@/src/presentation/views/admin/adminViewSupport";

interface AdminCalendarProps {
  viewMode: AdminViewMode;
  calendarDate: Date;
  getDayManeuvers: (date: Date) => Maneuver[];
  onOpenDay: (day: Date) => void;
  onSelectManeuver: (id: string, event: MouseEvent<HTMLElement>) => void;
  onLongPressSelect: (id: string) => void;
  children: ReactNode;
}

export function AdminCalendar({
  viewMode,
  calendarDate,
  getDayManeuvers,
  onOpenDay,
  onSelectManeuver,
  onLongPressSelect,
  children,
}: AdminCalendarProps) {
  if (viewMode === "week") {
    return (
      <WeekCalendar
        calendarDate={calendarDate}
        getDayManeuvers={getDayManeuvers}
        onOpenDay={onOpenDay}
        onSelectManeuver={onSelectManeuver}
        onLongPressSelect={onLongPressSelect}
      />
    );
  }

  if (viewMode === "month") {
    return (
      <MonthCalendar
        calendarDate={calendarDate}
        getDayManeuvers={getDayManeuvers}
        onOpenDay={onOpenDay}
      />
    );
  }

  return <>{children}</>;
}

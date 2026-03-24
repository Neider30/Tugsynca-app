import { type MouseEvent, useRef } from "react";
import { Clock } from "lucide-react";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { tugColorMap } from "@/src/shared/constants";
import {
  DIAS_SEMANA,
  getManeuverStartTime,
  obtenerNombreDia,
} from "@/src/presentation/views/admin/adminViewSupport";

interface WeekCalendarProps {
  calendarDate: Date;
  getDayManeuvers: (date: Date) => Maneuver[];
  onOpenDay: (date: Date) => void;
  onSelectManeuver: (id: string, event: MouseEvent<HTMLElement>) => void;
  onLongPressSelect?: (id: string) => void;
}

export function WeekCalendar({
  calendarDate,
  getDayManeuvers,
  onOpenDay,
  onSelectManeuver,
  onLongPressSelect,
}: WeekCalendarProps) {
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  function startLongPress(id: string) {
    if (!onLongPressSelect) {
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
      onLongPressSelect(id);
    }, 100);
  }

  function stopLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  const start = new Date(calendarDate);
  start.setDate(calendarDate.getDate() - calendarDate.getDay());

  const days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(start);
    d.setDate(start.getDate() + idx);
    return d;
  });

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-7">
      {days.map((day) => {
        const dayManeuvers = getDayManeuvers(day);
        const isToday = day.toDateString() === new Date().toDateString();
        const maneuverCount = dayManeuvers.length;
        const shouldShrink = maneuverCount > 4;

        return (
          <div
            key={`week-${day.getTime()}`}
            className={`flex flex-col overflow-hidden rounded-xl border-2 p-2 ${
              isToday ? "border-blue-400 bg-blue-50 shadow-md" : "border-gray-200 bg-white"
            }`}
            style={{ height: "280px" }}
            onClick={() => onOpenDay(day)}
          >
            <div className="mb-2 flex-shrink-0 text-center font-semibold">
              <div className={`${isToday ? "text-blue-600" : "text-gray-800"}`}>
                <div className="text-[10px] uppercase tracking-wide opacity-70">{obtenerNombreDia(day)}</div>
                <div className="text-xl font-bold">{day.getDate()}</div>
              </div>
              {maneuverCount > 0 ? (
                <div className="mt-0.5 text-[9px] text-gray-500">
                  {maneuverCount} maniobra{maneuverCount !== 1 ? "s" : ""}
                </div>
              ) : null}
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden pr-1" style={{ minHeight: 0 }}>
              {dayManeuvers.map((item) => (
                <div
                  key={item.id}
                  className={`select-none cursor-pointer break-words rounded-lg text-white ${
                    shouldShrink ? "p-1 text-[10px]" : "p-1.5 text-[11px] sm:p-2 sm:text-xs"
                  }`}
                  style={{
                    backgroundColor: tugColorMap[item.tug],
                    transition: "transform 0.15s ease-out",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                  }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.transform = "scale(1.02)";
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.transform = "scale(1)";
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onTouchStart={() => startLongPress(item.id)}
                  onTouchEnd={stopLongPress}
                  onTouchCancel={stopLongPress}
                  onClick={(event) => {
                    if (longPressTriggeredRef.current) {
                      longPressTriggeredRef.current = false;
                      event.preventDefault();
                      return;
                    }
                    onSelectManeuver(item.id, event);
                  }}
                >
                  <div className="truncate font-semibold" title={item.vesselName}>
                    {item.vesselName}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 opacity-90">
                    <Clock className={shouldShrink ? "h-2.5 w-2.5 flex-shrink-0" : "h-3 w-3 flex-shrink-0"} />
                    <span className="truncate">{getManeuverStartTime(item)}</span>
                  </div>
                  {!shouldShrink ? (
                    <div className="mt-0.5 truncate text-[10px] opacity-80" title={item.tug}>
                      {item.tug}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface MonthCalendarProps {
  calendarDate: Date;
  getDayManeuvers: (date: Date) => Maneuver[];
  onOpenDay: (date: Date) => void;
}

export function MonthCalendar({ calendarDate, getDayManeuvers, onOpenDay }: MonthCalendarProps) {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();
  const startingDayOfWeek = firstDayOfMonth.getDay();
  const calendarDays: Array<Date | null> = [];

  for (let i = 0; i < startingDayOfWeek; i += 1) {
    calendarDays.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    calendarDays.push(new Date(year, month, day));
  }

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-2">
        {DIAS_SEMANA.map((dia) => (
          <div key={dia} className="py-2 text-center text-sm font-semibold text-gray-600">
            {dia}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {calendarDays.map((day, idx) => {
          if (!day) {
            return <div key={`empty-${idx}`} className="h-32 rounded-lg bg-gray-50" />;
          }

          const dayManeuvers = getDayManeuvers(day);
          const isToday = day.toDateString() === new Date().toDateString();
          const maxVisible = 3;
          const hasMore = dayManeuvers.length > maxVisible;

          return (
            <div
              key={`month-day-${day.getTime()}`}
              className={`h-32 rounded-lg border-2 p-2 transition-all duration-200 hover:shadow-lg ${
                isToday
                  ? "border-blue-400 bg-blue-50 shadow-md"
                  : "border-gray-200 bg-white hover:border-blue-300"
              }`}
              onClick={() => onOpenDay(day)}
            >
              <div className={`mb-1 text-right ${isToday ? "text-lg font-bold text-blue-600" : "font-semibold text-gray-700"}`}>
                {day.getDate()}
              </div>

              <div className="space-y-1 overflow-hidden">
                {dayManeuvers.slice(0, maxVisible).map((item) => (
                  <div
                    key={item.id}
                    className="truncate rounded px-1.5 py-1 text-[10px] text-white transition-all hover:scale-105"
                    style={{ backgroundColor: tugColorMap[item.tug] }}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenDay(day);
                    }}
                    title={`${item.vesselName} - ${getManeuverStartTime(item)}`}
                  >
                    <div className="truncate font-semibold">
                      {getManeuverStartTime(item)} {item.vesselName}
                    </div>
                  </div>
                ))}

                {hasMore ? (
                  <div className="rounded bg-gray-100 py-0.5 text-center text-[10px] font-semibold text-gray-500">
                    +{dayManeuvers.length - maxVisible} mas
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

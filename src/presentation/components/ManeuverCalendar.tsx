"use client";

import { Edit2, Trash2 } from "lucide-react";
import { Calendar, EventProps, dateFnsLocalizer } from "react-big-calendar";
import type { NavigateAction, View } from "react-big-calendar";
import type { MouseEvent } from "react";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { es } from "date-fns/locale";
import { Maneuver } from "@/src/domain/entities/Maneuver";
import { tugColorMap } from "@/src/shared/constants";
import { formatEs } from "@/src/shared/date";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales: { es },
});

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: Maneuver;
}

function toEvents(items: Maneuver[]): CalendarEvent[] {
  return items.map((item) => {
    const start = new Date(item.scheduledAt);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    return {
      id: item.id,
      title: `${item.vesselName} - ${item.tug}`,
      start,
      end,
      resource: item,
    };
  });
}

function EventCard({ event }: EventProps<CalendarEvent>) {
  const data = event.resource;
  const typeLabel = data.type === "movimiento_barcaza" ? "INTRATERMINAL" : maneuverLabel(data.type);
  const terminalLabel =
    data.type === "movimiento_barcaza" && data.terminalTo
      ? `${data.terminal ?? ""} -> ${data.terminalTo}`
      : data.terminal ?? "N/A";

  return (
    <div className="h-full w-full rounded-xl px-2 py-1.5 text-white sm:px-3 sm:py-2">
      <div className="grid h-full grid-cols-[46px_1fr] items-start gap-1.5 sm:grid-cols-[58px_1fr] sm:gap-2">
        <div className="pt-0.5 text-center">
          <p className="text-base font-bold leading-none sm:text-[22px]">{format(new Date(data.scheduledAt), "HH")}</p>
          <p className="text-[10px] font-semibold leading-none opacity-95 sm:text-[12px]">:{format(new Date(data.scheduledAt), "mm")}</p>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-base font-extrabold leading-none sm:text-xl lg:text-[24px]">{data.vesselName}</p>
            <span className="shrink-0 rounded bg-white/25 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
              {data.tug}
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-semibold leading-tight text-white/95 sm:text-sm lg:text-[15px]">
            {data.agency} - {data.service} - {typeLabel} en {terminalLabel}
          </p>
        </div>
      </div>
    </div>
  );
}

function maneuverLabel(type: Maneuver["type"]): string {
  if (type === "atraque") {
    return "ATRAQUE";
  }

  if (type === "desatraque") {
    return "DESATRAQUE";
  }

  return "INTRATERMINAL";
}

interface ManeuverCalendarProps {
  items: Maneuver[];
  mode?: "calendar" | "general-cards";
  title?: string;
  subtitle?: string;
  showSelectAll?: boolean;
  allVisibleSelected?: boolean;
  selectedIds?: Set<string>;
  onSelectAllVisible?: (checked: boolean) => void;
  onToggleSelection?: (id: string, checked: boolean) => void;
  onCardClick?: (event: MouseEvent<HTMLElement>, item: Maneuver) => void;
  onEditItem?: (item: Maneuver) => void;
  onDeleteItem?: (item: Maneuver) => void;
  view?: View;
  date?: Date;
  onNavigate?: (date: Date, view: View, action: NavigateAction) => void;
  onView?: (view: View) => void;
  onSelectEvent?: (event: CalendarEvent) => void;
  toolbar?: boolean;
}

export function ManeuverCalendar({
  items,
  mode = "calendar",
  title,
  subtitle,
  showSelectAll = false,
  allVisibleSelected = false,
  selectedIds,
  onSelectAllVisible,
  onToggleSelection,
  onCardClick,
  onEditItem,
  onDeleteItem,
  view,
  date,
  onNavigate,
  onView,
  onSelectEvent,
  toolbar = true,
}: ManeuverCalendarProps) {
  const events = toEvents(items);

  if (mode === "general-cards") {
    const grouped = items.reduce<Record<string, Maneuver[]>>((acc, item) => {
      const key = format(new Date(item.scheduledAt), "yyyy-MM-dd");
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(item);
      return acc;
    }, {});

    return (
      <section className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-panel md:p-6">
        <div className="space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-[34px]">{title ?? "Todas las Maniobras"}</h3>
            <p className="text-sm font-medium text-slate-500">{subtitle ?? `${items.length} maniobra(s)`}</p>
          </div>

          <div className="max-h-[520px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2">
            {Object.entries(grouped).map(([dayKey, dayItems]) => (
              <section key={dayKey} className="mb-3">
                <header className="mb-2 flex items-end justify-between px-2">
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    {formatEs(new Date(`${dayKey}T00:00:00`), "EEE dd MMMM yyyy")}
                  </p>
                  {showSelectAll ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={(event) => onSelectAllVisible?.(event.target.checked)}
                      />
                      Seleccionar todo
                    </div>
                  ) : null}
                </header>

                <div className="space-y-1.5">
                  {dayItems.map((item) => {
                    const start = new Date(item.scheduledAt);
                    const end = item.estimatedEndAt
                      ? new Date(item.estimatedEndAt)
                      : new Date(start.getTime() + 60 * 60 * 1000);
                    const terminalLine =
                      item.type === "movimiento_barcaza" && item.terminalTo
                        ? `(${item.terminal ?? "N/A"} -> ${item.terminalTo})`
                        : `en ${item.terminal ?? "N/A"}`;

                    return (
                      <article
                        key={item.id}
                        onClick={(event) => onCardClick?.(event, item)}
                        className="cursor-pointer rounded-xl px-4 py-3 text-white shadow-sm transition hover:brightness-105"
                        style={{ backgroundColor: tugColorMap[item.tug] }}
                      >
                        <div className="grid grid-cols-[44px_1fr_auto] gap-2 sm:grid-cols-[56px_1fr_auto] sm:gap-3">
                          <div className="pt-0.5 text-center text-white/95">
                            <p className="text-lg font-extrabold leading-none sm:text-2xl">{format(start, "HH")}</p>
                            <p className="text-xs font-bold leading-none sm:text-sm">:{format(start, "mm")}</p>
                            <p className="mt-1 text-xs font-semibold leading-none opacity-95">{format(end, "HH:mm")}</p>
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-lg font-extrabold leading-none sm:text-2xl lg:text-[30px]">{item.vesselName}</p>
                              <span className="shrink-0 rounded bg-white/25 px-2 py-0.5 text-[11px] font-bold uppercase">
                                {item.tug}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-sm font-semibold text-white/95 sm:text-base lg:text-[18px]">
                              {item.agency} - {item.service} - {maneuverLabel(item.type)} {terminalLine}
                            </p>
                          </div>

                          <div className="flex items-start gap-2 pt-1">
                            {onToggleSelection && selectedIds ? (
                              <input
                                type="checkbox"
                                checked={selectedIds.has(item.id)}
                                onClick={(event) => event.stopPropagation()}
                                onChange={(event) => onToggleSelection(item.id, event.target.checked)}
                              />
                            ) : null}
                            {onEditItem ? (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onEditItem(item);
                                }}
                                className="rounded bg-white/20 p-1.5 text-white transition hover:bg-white/30"
                                title="Editar"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {onDeleteItem ? (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onDeleteItem(item);
                                }}
                                className="rounded bg-white/20 p-1.5 text-white transition hover:bg-white/30"
                                title="Eliminar"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}

            {!items.length ? (
              <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">
                No hay maniobras para mostrar en esta vista.
              </p>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-panel md:p-6">
      <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{title ?? "Calendario de maniobras"}</h2>
          <p className="text-sm text-slate-500">
            {subtitle ?? formatEs(new Date(), "EEEE, dd 'de' MMMM yyyy")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(tugColorMap).map(([name, color]) => (
            <span key={name} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
              {name}
            </span>
          ))}
        </div>
      </div>

      <div className="h-[420px] overflow-hidden rounded-xl border border-slate-200 sm:h-[480px]">
        <Calendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          view={view}
          date={date}
          onNavigate={onNavigate}
          onView={onView}
          toolbar={toolbar}
          defaultView="week"
          views={["month", "week", "day", "agenda"]}
          onSelectEvent={onSelectEvent}
          eventPropGetter={(event) => ({
            style: {
              backgroundColor: tugColorMap[event.resource.tug],
              color: "#ffffff",
              borderRadius: "8px",
              border: "none",
              padding: "0px",
            },
          })}
          components={{ event: EventCard }}
          messages={{
            today: "Hoy",
            previous: "Atras",
            next: "Siguiente",
            month: "Mes",
            week: "Semana",
            day: "Dia",
            agenda: "Agenda",
            noEventsInRange: "No hay maniobras en este rango",
          }}
        />
      </div>
    </section>
  );
}

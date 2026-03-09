"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";

type PickerType = "date" | "time" | "month" | "datetime-local";

const WEEK_DAYS = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"];
const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function parseYMD(value: string): Date | null {
  if (!value || !value.includes("-")) {
    return null;
  }

  const [yRaw, mRaw, dRaw] = value.split("-");
  const y = Number(yRaw);
  const m = Number(mRaw);
  const d = Number(dRaw);

  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }

  return new Date(y, m - 1, d);
}

function parseYM(value: string): Date | null {
  if (!value || !value.includes("-")) {
    return null;
  }

  const [yRaw, mRaw] = value.split("-");
  const y = Number(yRaw);
  const m = Number(mRaw);

  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    return null;
  }

  return new Date(y, m - 1, 1);
}

function toYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toYM(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDisplayDate(value: string): string {
  const parsed = parseYMD(value);
  if (!parsed) {
    return "";
  }

  const d = String(parsed.getDate()).padStart(2, "0");
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const y = String(parsed.getFullYear());
  return `${d}/${m}/${y}`;
}

function formatDisplayMonth(value: string): string {
  const parsed = parseYM(value);
  if (!parsed) {
    return "";
  }

  return `${MONTH_NAMES[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

function parseHHmm(value: string): { hour: number; minute: number } | null {
  if (!value || !value.includes(":")) {
    return null;
  }

  const [hourRaw, minuteRaw] = value.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);

  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return { hour, minute };
}

function toHHmm(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function normalizeMinuteStep(step?: number): number {
  if (!step || step <= 0) {
    return 5;
  }

  const fromSeconds = Math.round(step / 60);
  if (!Number.isFinite(fromSeconds) || fromSeconds <= 0 || fromSeconds > 60) {
    return 5;
  }

  return fromSeconds;
}

function roundToStep(minute: number, minuteStep: number): number {
  const rounded = Math.round(minute / minuteStep) * minuteStep;
  return Math.min(59, Math.max(0, rounded));
}

function angleForHour(hour: number): number {
  return (hour % 12) * 30;
}

function angleForMinute(minute: number): number {
  return minute * 6;
}

function pointOnClock(angle: number, radius: number): { left: string; top: string } {
  const radians = ((angle - 90) * Math.PI) / 180;
  const x = Math.cos(radians) * radius;
  const y = Math.sin(radians) * radius;

  return {
    left: `calc(50% + ${x}px)`,
    top: `calc(50% + ${y}px)`,
  };
}

interface PickerInputProps {
  type: PickerType;
  value: string;
  onChange: (value: string) => void;
  inputAriaLabel?: string;
  placeholder?: string;
  className?: string;
  wrapperClassName?: string;
  buttonClassName?: string;
  ariaLabel?: string;
  step?: number;
  readOnly?: boolean;
  disabled?: boolean;
}

export function PickerInput({
  type,
  value,
  onChange,
  inputAriaLabel,
  placeholder,
  className,
  wrapperClassName,
  buttonClassName,
  ariaLabel,
  step,
  readOnly,
  disabled,
}: PickerInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const suppressOpenUntilRef = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(new Date());
  const [draftDate, setDraftDate] = useState<Date>(new Date());
  const [clockPhase, setClockPhase] = useState<"hour" | "minute">("hour");
  const [draftHour, setDraftHour] = useState(0);
  const [draftMinute, setDraftMinute] = useState(0);
  const [popupStyle, setPopupStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const isTime = type === "time";
  const usesCustomCalendar = type === "date" || type === "month";
  const usesCustomClock = type === "time";
  const minuteStep = useMemo(() => normalizeMinuteStep(step), [step]);

  const selectedDate = useMemo(() => {
    if (type === "date") {
      return parseYMD(value);
    }

    if (type === "month") {
      return parseYM(value);
    }

    return null;
  }, [type, value]);

  const displayValue = useMemo(() => {
    if (type === "date") {
      return formatDisplayDate(value);
    }

    if (type === "month") {
      return formatDisplayMonth(value);
    }

    if (type === "time") {
      return value;
    }

    return value;
  }, [type, value]);

  const displayPlaceholder = useMemo(() => {
    if (placeholder) {
      return placeholder;
    }

    if (type === "date") {
      return "Seleccionar fecha";
    }

    if (type === "month") {
      return "Seleccionar mes";
    }

    if (type === "time") {
      return "Seleccionar hora";
    }

    return "";
  }, [placeholder, type]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleOutsideClick(event: MouseEvent) {
      if (!wrapperRef.current) {
        return;
      }

      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (path.includes(wrapperRef.current)) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (!wrapperRef.current.contains(target)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  function repositionPopup(mode: "calendar" | "clock") {
    if (!wrapperRef.current) {
      return;
    }

    const rect = wrapperRef.current.getBoundingClientRect();
    const margin = 8;
    const fallbackWidth = 320;
    const fallbackHeight = mode === "clock" ? 430 : 400;

    const popupWidth = popupRef.current?.offsetWidth ?? Math.min(fallbackWidth, window.innerWidth - margin * 2);
    const popupHeight = popupRef.current?.offsetHeight ?? Math.min(fallbackHeight, window.innerHeight - margin * 2);

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - margin) {
      left = window.innerWidth - popupWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const preferredBelowTop = rect.bottom + 10;
    let top = preferredBelowTop;

    // Keep popup below by default and only lift it the minimum required to fit.
    const overflowBottom = top + popupHeight - (window.innerHeight - margin);
    if (overflowBottom > 0) {
      top -= overflowBottom;
    }

    // Final viewport clamp for very small screens.
    const maxTop = Math.max(margin, window.innerHeight - popupHeight - margin);
    if (top < margin) {
      top = margin;
    }
    if (top > maxTop) {
      top = maxTop;
    }

    setPopupStyle({ top, left });
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const mode = usesCustomClock ? "clock" : "calendar";
    repositionPopup(mode);

    // Reposition once the popup has rendered and we can read real dimensions.
    const frame = window.requestAnimationFrame(() => {
      repositionPopup(mode);
    });

    function handleWindowReposition() {
      repositionPopup(mode);
    }

    window.addEventListener("resize", handleWindowReposition);
    window.addEventListener("scroll", handleWindowReposition, true);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", handleWindowReposition);
      window.removeEventListener("scroll", handleWindowReposition, true);
    };
  }, [isOpen, usesCustomClock, usesCustomCalendar]);

  function openCalendar() {
    if (Date.now() < suppressOpenUntilRef.current) {
      return;
    }

    const base = selectedDate ?? new Date();
    setViewDate(new Date(base.getFullYear(), base.getMonth(), 1));
    setDraftDate(base);
    repositionPopup("calendar");
    setIsOpen(true);
  }

  function openClock() {
    if (Date.now() < suppressOpenUntilRef.current) {
      return;
    }

    const parsed = parseHHmm(value);
    const now = new Date();
    const nextHour = parsed?.hour ?? now.getHours();
    const nextMinute = parsed?.minute ?? roundToStep(now.getMinutes(), minuteStep);

    setDraftHour(nextHour);
    setDraftMinute(nextMinute);
    setClockPhase("hour");
    repositionPopup("clock");
    setIsOpen(true);
  }

  function closeCalendar() {
    suppressOpenUntilRef.current = Date.now() + 250;
    setIsOpen(false);
  }

  function acceptCalendar() {
    if (type === "date") {
      onChange(toYMD(draftDate));
    } else if (type === "month") {
      onChange(toYM(draftDate));
    }

    suppressOpenUntilRef.current = Date.now() + 250;
    setIsOpen(false);
  }

  function acceptClock() {
    onChange(toHHmm(draftHour, draftMinute));
    suppressOpenUntilRef.current = Date.now() + 250;
    setIsOpen(false);
  }

  function selectHour(hour: number) {
    setDraftHour(hour);
    setClockPhase("minute");
  }

  function selectMinute(minute: number) {
    setDraftMinute(minute);
    onChange(toHHmm(draftHour, minute));
    suppressOpenUntilRef.current = Date.now() + 250;
    setIsOpen(false);
  }

  function selectCalendarDay(day: Date) {
    setDraftDate(day);

    if (type === "date") {
      onChange(toYMD(day));
      suppressOpenUntilRef.current = Date.now() + 250;
      setIsOpen(false);
    }
  }

  function moveMonth(offset: number) {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + offset, 1));
  }

  function getCalendarDays(): Date[] {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Date[] = [];

    for (let i = 0; i < firstDay; i += 1) {
      cells.push(new Date(year, month, i - firstDay + 1));
    }

    for (let day = 1; day <= totalDays; day += 1) {
      cells.push(new Date(year, month, day));
    }

    while (cells.length < 42) {
      const nextIndex = cells.length - totalDays - firstDay + 1;
      cells.push(new Date(year, month + 1, nextIndex));
    }

    return cells;
  }

  function openNativePicker() {
    if (disabled) {
      return;
    }

    if (usesCustomCalendar) {
      openCalendar();
      return;
    }

    if (usesCustomClock) {
      openClock();
      return;
    }

    inputRef.current?.focus();
    inputRef.current?.showPicker?.();
  }

  const hidesNativeIndicator =
    type === "date" || type === "time" || type === "month" || type === "datetime-local";

  return (
    <div ref={wrapperRef} className={`relative ${wrapperClassName ?? ""}`}>
      {usesCustomCalendar ? (
        <>
          <input
            aria-label={inputAriaLabel}
            type="text"
            value={displayValue}
            onClick={openNativePicker}
            readOnly
            disabled={disabled}
            placeholder={displayPlaceholder}
            className={`w-full rounded-xl border-2 border-blue-200 bg-white p-3 pr-12 text-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${className ?? ""}`}
          />

          <button
            type="button"
            onClick={openNativePicker}
            disabled={disabled}
            aria-label={ariaLabel ?? "Abrir calendario"}
            className={`absolute inset-y-0 right-1 my-1 rounded-lg px-3 text-blue-600 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName ?? ""}`}
          >
            <CalendarDays className="h-5 w-5" />
          </button>

          {isOpen ? (
            <div
              ref={popupRef}
              className="fixed z-[120] w-[min(320px,calc(100vw-16px))] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.2)]"
              style={{ top: popupStyle.top, left: popupStyle.left }}
            >
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => moveMonth(-1)}
                  className="rounded-lg p-1.5 text-slate-700 transition hover:bg-slate-100"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="text-center">
                  <p className="text-2xl font-semibold text-slate-800">{viewDate.getFullYear()}</p>
                  <p className="text-sm text-slate-500">{MONTH_NAMES[viewDate.getMonth()]}</p>
                </div>

                <button
                  type="button"
                  onClick={() => moveMonth(1)}
                  className="rounded-lg p-1.5 text-slate-700 transition hover:bg-slate-100"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 pb-2">
                {WEEK_DAYS.map((day) => (
                  <span key={day} className="text-center text-xs font-semibold text-slate-500">
                    {day}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {getCalendarDays().map((day) => {
                  const isCurrentMonth = day.getMonth() === viewDate.getMonth();
                  const isSelected = sameDay(day, draftDate);

                  return (
                    <button
                      key={toYMD(day)}
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectCalendarDay(day);
                      }}
                      className={`h-9 rounded-lg text-sm font-semibold transition ${
                        isSelected
                          ? "bg-[#2f66dd] text-white shadow-[0_4px_12px_rgba(47,102,221,0.35)]"
                          : isCurrentMonth
                            ? "text-slate-700 hover:bg-slate-100"
                            : "text-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={closeCalendar}
                  className="rounded-lg px-4 py-2 font-semibold text-[#2f66dd] transition hover:bg-[#edf3ff]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={acceptCalendar}
                  className="rounded-lg bg-[#2f66dd] px-6 py-2 font-semibold text-white shadow-[0_4px_12px_rgba(47,102,221,0.35)] transition hover:bg-[#295bc9]"
                >
                  Aceptar
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : usesCustomClock ? (
        <>
          <input
            aria-label={inputAriaLabel}
            type="text"
            value={displayValue}
            onClick={openNativePicker}
            readOnly
            disabled={disabled}
            placeholder={displayPlaceholder}
            className={`w-full rounded-xl border-2 border-blue-200 bg-white p-3 pr-12 text-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${className ?? ""}`}
          />

          <button
            type="button"
            onClick={openNativePicker}
            disabled={disabled}
            aria-label={ariaLabel ?? "Abrir selector de hora"}
            className={`absolute inset-y-0 right-1 my-1 rounded-lg px-3 text-blue-600 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName ?? ""}`}
          >
            <Clock className="h-5 w-5" />
          </button>

          {isOpen ? (
            <div
              ref={popupRef}
              className="fixed z-[120] w-[min(320px,calc(100vw-16px))] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.2)]"
              style={{ top: popupStyle.top, left: popupStyle.left }}
            >
              <p className="text-sm font-semibold text-slate-600">Selecciona una hora</p>

              <div className="mt-2 flex items-end gap-1 text-[46px] leading-none text-slate-800">
                <button
                  type="button"
                  onClick={() => setClockPhase("hour")}
                  className={`rounded px-1 ${clockPhase === "hour" ? "text-slate-800" : "text-slate-400"}`}
                >
                  {String(draftHour).padStart(2, "0")}
                </button>
                <span className="text-slate-400">:</span>
                <button
                  type="button"
                  onClick={() => setClockPhase("minute")}
                  className={`rounded px-1 ${clockPhase === "minute" ? "text-slate-800" : "text-slate-400"}`}
                >
                  {String(draftMinute).padStart(2, "0")}
                </button>
              </div>

              <div className="mt-4 flex justify-center">
                <div className="relative h-[210px] w-[210px] rounded-full bg-slate-100">
                  <span className="pointer-events-none absolute left-1/2 top-1/2 z-30 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4d8df1]" />

                  <div
                    className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-0.5 origin-left bg-[#4d8df1]"
                    style={{
                      width:
                        clockPhase === "minute"
                          ? "82px"
                          : draftHour === 0 || draftHour > 12
                            ? "56px"
                            : "82px",
                      transform: `translateY(-50%) rotate(${(clockPhase === "minute" ? angleForMinute(draftMinute) : angleForHour(draftHour)) - 90}deg)`,
                    }}
                  />

                  <span
                    className="pointer-events-none absolute z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4d8df1]"
                    style={
                      clockPhase === "minute"
                        ? pointOnClock(angleForMinute(draftMinute), 82)
                        : pointOnClock(
                            angleForHour(draftHour),
                            draftHour === 0 || draftHour > 12 ? 56 : 82
                          )
                    }
                  />

                  {clockPhase === "hour"
                    ? [
                        1,
                        2,
                        3,
                        4,
                        5,
                        6,
                        7,
                        8,
                        9,
                        10,
                        11,
                        12,
                      ].map((hour) => (
                        <button
                          key={`hour-outer-${hour}`}
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault();
                            selectHour(hour === 12 ? 12 : hour);
                          }}
                          className={`absolute z-40 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full text-sm font-semibold ${draftHour === hour || (hour === 12 && draftHour === 12) ? "bg-[#4d8df1] text-white" : "text-slate-700 hover:bg-slate-200"}`}
                          style={pointOnClock(angleForHour(hour), 82)}
                        >
                          {hour}
                        </button>
                      ))
                    : null}

                  {clockPhase === "hour"
                    ? [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map((hour) => (
                        <button
                          key={`hour-inner-${hour}`}
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault();
                            selectHour(hour);
                          }}
                          className={`absolute z-40 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full text-xs font-semibold ${draftHour === hour ? "bg-[#4d8df1] text-white" : "text-slate-700 hover:bg-slate-200"}`}
                          style={pointOnClock(angleForHour(hour), 56)}
                        >
                          {hour}
                        </button>
                      ))
                    : null}

                  {clockPhase === "minute"
                    ? Array.from({ length: Math.ceil(60 / minuteStep) }, (_, index) => {
                        const minuteValue = Math.min(59, index * minuteStep);
                        return (
                          <button
                            key={`minute-${minuteValue}`}
                            type="button"
                            onMouseDown={(event) => {
                              event.preventDefault();
                              selectMinute(minuteValue);
                            }}
                            className={`absolute z-40 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full text-sm font-semibold ${draftMinute === minuteValue ? "bg-[#4d8df1] text-white" : "text-slate-700 hover:bg-slate-200"}`}
                            style={pointOnClock(angleForMinute(minuteValue), 82)}
                          >
                            {String(minuteValue).padStart(2, "0")}
                          </button>
                        );
                      })
                    : null}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={closeCalendar}
                  className="rounded-lg px-4 py-2 font-semibold text-[#2f66dd] transition hover:bg-[#edf3ff]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={acceptClock}
                  className="rounded-lg bg-[#2f66dd] px-6 py-2 font-semibold text-white shadow-[0_4px_12px_rgba(47,102,221,0.35)] transition hover:bg-[#295bc9]"
                >
                  Aceptar
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <input
            ref={inputRef}
            aria-label={inputAriaLabel}
            type={type}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            step={step}
            readOnly={readOnly}
            disabled={disabled}
            className={`w-full rounded-xl border-2 border-blue-200 bg-white p-3 pr-12 transition [color-scheme:light] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${hidesNativeIndicator ? "[&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:pointer-events-none" : ""} ${className ?? ""}`}
          />
          <button
            type="button"
            onClick={openNativePicker}
            disabled={disabled}
            aria-label={ariaLabel ?? (isTime ? "Abrir selector de hora" : "Abrir calendario")}
            className={`absolute inset-y-0 right-1 my-1 rounded-lg px-3 text-blue-600 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName ?? ""}`}
          >
            {isTime ? <Clock className="h-5 w-5" /> : <CalendarDays className="h-5 w-5" />}
          </button>
        </>
      )}
    </div>
  );
}

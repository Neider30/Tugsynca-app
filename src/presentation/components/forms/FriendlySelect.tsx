"use client";

import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

interface FriendlySelectOption {
  value: string;
  label: string;
}

interface FriendlySelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FriendlySelectOption[];
  className?: string;
  menuClassName?: string;
  useFixedMenu?: boolean;
  inputAriaLabel?: string;
  disabled?: boolean;
}

export function FriendlySelect({
  value,
  onChange,
  options,
  className,
  menuClassName,
  useFixedMenu = false,
  inputAriaLabel,
  disabled = false,
}: FriendlySelectProps) {
  const [isDesktop, setIsDesktop] = useState(false);
  const [open, setOpen] = useState(false);
  const [fixedMenuStyle, setFixedMenuStyle] = useState<CSSProperties | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 769px)");
    const sync = () => setIsDesktop(media.matches);

    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current) {
        return;
      }

      const target = event.target;
      if (target instanceof Node && !rootRef.current.contains(target)) {
        setOpen(false);
      }
    }

    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!isDesktop) {
      setOpen(false);
    }
  }, [isDesktop]);

  useEffect(() => {
    if (!open || !isDesktop || !useFixedMenu) {
      return;
    }

    function updatePosition() {
      if (!rootRef.current) {
        return;
      }

      const rect = rootRef.current.getBoundingClientRect();
      setFixedMenuStyle({
        top: rect.bottom + 6,
        left: rect.left,
        minWidth: Math.max(rect.width, 220),
      });
    }

    updatePosition();

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isDesktop, open, useFixedMenu]);

  const selectedLabel = useMemo(() => {
    return options.find((item) => item.value === value)?.label ?? options[0]?.label ?? "Seleccionar";
  }, [options, value]);

  function selectAndClose(nextValue: string) {
    onChange(nextValue);
    setOpen(false);
  }

  if (!isDesktop) {
    return (
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={className}
        aria-label={inputAriaLabel}
        disabled={disabled}
      >
        {options.map((item) => (
          <option key={`${item.value}-${item.label}`} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex w-full items-center justify-between ${className ?? ""}`}
        aria-label={inputAriaLabel}
        aria-expanded={open}
        disabled={disabled}
      >
        <span className="truncate text-left">{selectedLabel}</span>
        <ChevronDown className={`ml-2 h-4 w-4 flex-shrink-0 transition ${open ? "rotate-180" : "rotate-0"}`} />
      </button>

      {open ? (
        <div
          className={
            menuClassName ??
            (useFixedMenu
              ? "fixed z-[220] max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-[0_12px_24px_rgba(15,23,42,0.18)]"
              : "absolute left-0 right-0 top-[calc(100%+6px)] z-[120] max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-[0_12px_24px_rgba(15,23,42,0.18)]")
          }
          style={useFixedMenu ? fixedMenuStyle : undefined}
        >
          {options.map((item) => {
            const selected = item.value === value;
            return (
              <button
                key={`${item.value}-${item.label}`}
                type="button"
                onPointerDown={(event) => {
                  // Apply value instantly on first press and close immediately.
                  event.preventDefault();
                  selectAndClose(item.value);
                }}
                onClick={() => selectAndClose(item.value)}
                className={`flex w-full items-center rounded-xl px-3 py-2 text-sm transition ${
                  selected
                    ? "bg-blue-600 font-semibold text-white"
                    : "text-slate-700 hover:bg-blue-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

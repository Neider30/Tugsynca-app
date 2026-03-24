"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { LogOut, ShipWheel } from "lucide-react";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { getRoleConfig } from "./RoleBadge";

interface ProfileMenuProps {
  user: UserProfile;
  onLogout: () => Promise<void>;
  iconClassName?: string;
  triggerIcon?: ReactNode;
}

export function ProfileMenu({ user, onLogout, iconClassName, triggerIcon }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [panelReady, setPanelReady] = useState(false);
  const [mounted, setMounted] = useState(false);

  const currentRole = useMemo(() => getRoleConfig(user.role), [user.role]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current) {
        return;
      }

      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (path.includes(rootRef.current)) {
        return;
      }
      if (panelRef.current && path.includes(panelRef.current)) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (!rootRef.current.contains(target) && (!panelRef.current || !panelRef.current.contains(target))) {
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

  function repositionPanel() {
    if (!triggerRef.current) {
      return;
    }

    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 8;
    const panelWidth = Math.min(290, window.innerWidth - margin * 2);
    const panelHeight = panelRef.current?.offsetHeight ?? 220;

    let left = rect.left;
    if (left + panelWidth > window.innerWidth - margin) {
      left = window.innerWidth - panelWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    let top = rect.bottom + 8;
    if (top + panelHeight > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - panelHeight - 8);
    }

    setPanelStyle({ top, left });
  }

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    repositionPanel();
    setPanelReady(true);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setPanelReady(false);
      return;
    }

    repositionPanel();
    const frame = window.requestAnimationFrame(repositionPanel);

    function onWindowChange() {
      repositionPanel();
    }

    window.addEventListener("resize", onWindowChange);
    window.addEventListener("scroll", onWindowChange, true);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", onWindowChange);
      window.removeEventListener("scroll", onWindowChange, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Abrir perfil"
        onClick={() => {
          if (open) {
            setOpen(false);
            setPanelReady(false);
            return;
          }

          setOpen(true);
        }}
        className={
          iconClassName ??
          "flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-md transition hover:bg-slate-800"
        }
      >
        {triggerIcon ?? <ShipWheel className="h-5 w-5" />}
      </button>

      {open && mounted
        ? createPortal(
            <div
              ref={panelRef}
              className="fixed z-[2147483647] w-[min(290px,calc(100vw-16px))] rounded-xl border border-slate-300 bg-white p-3 opacity-100 shadow-[0_18px_48px_rgba(15,23,42,0.25)]"
              style={{
                top: panelStyle.top,
                left: panelStyle.left,
                visibility: panelReady ? "visible" : "hidden",
              }}
            >
              <p className="text-sm font-bold text-slate-900">{user.fullName}</p>
              <p className="mt-1 text-xs text-slate-500">{user.email}</p>

              <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Rol</p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                  <currentRole.icon className="h-3.5 w-3.5" />
                  {currentRole.label}
                </p>
                {user.tug ? <p className="mt-1 text-xs text-slate-500">Remolcador: {user.tug}</p> : null}
              </div>

              <div className="mt-3 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesion
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

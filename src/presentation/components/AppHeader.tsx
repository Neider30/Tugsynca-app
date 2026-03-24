"use client";

import { ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { ProfileMenu } from "./ProfileMenu";

import { getRoleConfig } from "./RoleBadge";

interface AppHeaderProps {
  user: UserProfile;
  onLogout?: () => Promise<void>;
  title?: string;
  subtitle?: string;
  profileIconClassName?: string;
  triggerIcon?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  showOperationBadge?: boolean;
  showProfileMenu?: boolean;
}

export function AppHeader({
  user,
  onLogout,
  title = "TugSync GPC TUGS",
  subtitle = "Planificador de maniobras",
  profileIconClassName,
  triggerIcon,
  actions,
  children,
  className,
  showOperationBadge = true,
  showProfileMenu,
}: AppHeaderProps) {
  const currentRole = getRoleConfig(user.role);
  const shouldShowProfileMenu = showProfileMenu ?? Boolean(onLogout);

  return (
    <header className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6 ${className ?? ""}`.trim()}>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          {shouldShowProfileMenu && onLogout ? (
            <ProfileMenu
              user={user}
              onLogout={onLogout}
              iconClassName={profileIconClassName}
              triggerIcon={triggerIcon}
            />
          ) : (
            <div className="flex h-[56px] w-[56px] items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              {triggerIcon ?? <currentRole.icon className="h-7 w-7" />}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{title}</h1>
            <p className="text-sm text-slate-500">{subtitle}</p>
          </div>
        </div>

        {actions ? <div className="flex items-center gap-3 md:ml-auto">{actions}</div> : null}
      </div>

      {showOperationBadge ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-700">
          <CalendarDays className="h-3.5 w-3.5" />
          Operacion integrada para BARU, ROSARIO, TESORO y DON ANIBAL
        </div>
      ) : null}

      {children ? <div className="mt-4">{children}</div> : null}
    </header>
  );
}

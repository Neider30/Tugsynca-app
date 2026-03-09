import { Shield, Anchor, Building2, Wrench } from "lucide-react";
import { ComponentType } from "react";
import { UserRole } from "@/src/domain/entities/UserProfile";

type RoleConfigItem = {
  label: string;
  className: string;
  icon: ComponentType<{ className?: string }>;
};

const roleConfig: Record<
  UserRole,
  RoleConfigItem
> = {
  admin: { label: "Administrador", className: "bg-sky-100 text-sky-700", icon: Shield },
  capitan: { label: "Capitan", className: "bg-amber-100 text-amber-700", icon: Anchor },
  oficina: { label: "Oficina", className: "bg-emerald-100 text-emerald-700", icon: Building2 },
  OfficeGPCTugs: { label: "Office GPC Tugs", className: "bg-emerald-100 text-emerald-700", icon: Building2 },
  operario: { label: "Operario", className: "bg-orange-100 text-orange-700", icon: Wrench },
};

export function getRoleConfig(role: UserRole): RoleConfigItem {
  return roleConfig[role];
}

export function RoleBadge({ role }: { role: UserRole }) {
  const config = getRoleConfig(role);
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${config.className}`}>
      <Icon className="h-3.5 w-3.5" />
      {config.label}
    </span>
  );
}

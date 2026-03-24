"use client";

import { Filter, Search, X } from "lucide-react";
import { FriendlySelect } from "@/src/presentation/components/forms/FriendlySelect";

interface AdminFiltersProps {
  searchTerm: string;
  selectedTug: string;
  results: number;
  tugOptions: Array<{ value: string; label: string }>;
  tugSelectClassName: string;
  onSearchTermChange: (value: string) => void;
  onSelectedTugChange: (value: string) => void;
}

export function AdminFilters({
  searchTerm,
  selectedTug,
  results,
  tugOptions,
  tugSelectClassName,
  onSearchTermChange,
  onSelectedTugChange,
}: AdminFiltersProps) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_auto]">
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
        <input
          value={searchTerm}
          onChange={(event) => onSearchTermChange(event.target.value)}
          placeholder="Buscar por buque, remolcador, agencia..."
          className="w-full rounded-lg border-2 border-slate-200 py-2.5 pl-9 pr-10 text-sm outline-none transition focus:border-blue-500"
        />
        {searchTerm ? (
          <button
            type="button"
            onClick={() => onSearchTermChange("")}
            className="absolute right-2 top-2.5 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Limpiar busqueda"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </label>

      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-600">Resultados:</span>
        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
          {results}
        </span>
      </div>

      <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Filter className="h-4 w-4 text-slate-500" />
        <label className="flex items-center gap-2">
          Remolcador:
          <FriendlySelect
            value={selectedTug}
            onChange={onSelectedTugChange}
            options={tugOptions}
            className={tugSelectClassName}
          />
        </label>
      </div>
    </div>
  );
}

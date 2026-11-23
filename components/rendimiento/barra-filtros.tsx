"use client";

import { CalendarRange, ShieldCheck } from "lucide-react";
import { claseControl } from "@/components/ui";
import { hoy } from "@/lib/fechas";
import type { FiltroRendimiento, Terreno } from "@/services/produccion";
import { PERIODOS, Periodo } from "./filtros";

/** Filtros en una sola fila: lote, período, rango propio y «solo validados». */
export function BarraFiltros({
  terrenos,
  lote,
  periodo,
  filtro,
  cambiar,
}: {
  terrenos?: Terreno[];
  lote?: number | null;
  periodo: Periodo;
  filtro: FiltroRendimiento;
  cambiar: (c: Record<string, string | null>) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:flex-wrap lg:items-end">
      {terrenos && (
        <label className="flex min-w-56 flex-1 flex-col gap-1.5">
          <span className="text-xs font-bold text-foreground">Lote</span>
          <select
            className={claseControl}
            value={lote ?? ""}
            onChange={(e) => cambiar({ lote: e.target.value })}
          >
            {terrenos.map((t) => (
              <optgroup key={t.id} label={`${t.codigo} · ${t.nombre}${t.estado !== "ACTIVO" ? " (retirado)" : ""}`}>
                {t.lotes.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.codigo} · {l.nombre} — {l.cosechas} {l.cosechas === 1 ? "cosecha" : "cosechas"}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      <label className="flex min-w-48 flex-col gap-1.5">
        <span className="text-xs font-bold text-foreground">Período</span>
        <select
          className={claseControl}
          value={periodo}
          onChange={(e) => {
            const p = e.target.value as Periodo;
            cambiar(
              p === "otro"
                ? { periodo: p, desde: filtro.desde, hasta: filtro.hasta }
                : { periodo: p, desde: null, hasta: null },
            );
          }}
        >
          {PERIODOS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.texto}
            </option>
          ))}
        </select>
      </label>

      {periodo === "otro" && (
        <div className="flex gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-foreground">Desde</span>
            <input
              type="date"
              className={claseControl}
              value={filtro.desde}
              max={filtro.hasta}
              onChange={(e) => e.target.value && cambiar({ desde: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-foreground">Hasta</span>
            <input
              type="date"
              className={claseControl}
              value={filtro.hasta}
              min={filtro.desde}
              max={hoy()}
              onChange={(e) => e.target.value && cambiar({ hasta: e.target.value })}
            />
          </label>
        </div>
      )}

      <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground select-none">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--primary)]"
          checked={filtro.soloValidados}
          onChange={(e) => cambiar({ solo: e.target.checked ? "1" : null })}
        />
        <ShieldCheck size={15} className="text-primary" />
        Solo validados
      </label>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground lg:ml-auto lg:h-10">
        <CalendarRange size={14} />
        Según la fecha de realización de cada cosecha
      </p>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { MousePointerClick } from "lucide-react";
import { fechaCorta } from "@/lib/fechas";
import { kg, kgFruto, num } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { PlantaRendimiento } from "@/services/produccion";

/** Escala secuencial de un solo tono (verde de datos), de claro a oscuro. */
const NIVELES = 5;
const INTENSIDAD = [22, 40, 58, 78, 100]; // % de --dato mezclado con el fondo de la tarjeta

const colorNivel = (nivel: number) => `color-mix(in oklab, var(--dato) ${INTENSIDAD[nivel - 1]}%, var(--card))`;
const kgCorto = (v: number) => new Intl.NumberFormat("es-EC", { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);

/**
 * HU02 – Mapa de rendimiento: el lote como cuadrícula (fila × columna), cada
 * planta coloreada según los kg cosechados en el período. Muestra en qué zona
 * del lote se produce más o menos. Al tocar una planta se abre su detalle.
 */
export function MapaRendimiento({
  plantas,
  onElegir,
}: {
  plantas: PlantaRendimiento[];
  onElegir: (id: number) => void;
}) {
  const [activa, setActiva] = useState<PlantaRendimiento | null>(null);

  const mapa = useMemo(() => {
    const ubicadas = plantas.filter((p) => p.fila !== null && p.columna !== null);
    if (ubicadas.length === 0) return null;
    const filas = ubicadas.map((p) => p.fila as number);
    const columnas = ubicadas.map((p) => p.columna as number);
    const f0 = Math.min(...filas);
    const f1 = Math.max(...filas);
    const c0 = Math.min(...columnas);
    const c1 = Math.max(...columnas);
    const porCelda = new Map(ubicadas.map((p) => [`${p.fila}-${p.columna}`, p]));
    const maximo = Math.max(0, ...ubicadas.map((p) => p.pesoKg));
    return {
      filas: Array.from({ length: f1 - f0 + 1 }, (_, i) => f0 + i),
      columnas: Array.from({ length: c1 - c0 + 1 }, (_, i) => c0 + i),
      porCelda,
      maximo,
      sinUbicar: plantas.length - ubicadas.length,
    };
  }, [plantas]);

  if (!mapa) {
    return (
      <p className="px-5 py-10 text-center text-sm text-muted-foreground">
        Las plantas de este lote no tienen fila y columna registradas.
      </p>
    );
  }

  const nivel = (p: PlantaRendimiento) =>
    p.cosechas === 0 || mapa.maximo === 0 ? 0 : Math.min(NIVELES, Math.max(1, Math.ceil((p.pesoKg / mapa.maximo) * NIVELES)));
  const tramo = mapa.maximo / NIVELES;

  return (
    <div className="space-y-4 p-5">
      <div className="overflow-x-auto">
        <div
          className="mx-auto grid w-max gap-1.5"
          style={{ gridTemplateColumns: `auto repeat(${mapa.columnas.length}, minmax(2.75rem, 3.5rem))` }}
        >
          {/* Encabezado de columnas */}
          <span />
          {mapa.columnas.map((c) => (
            <span key={`c${c}`} className="text-center text-[10px] font-bold text-muted-foreground">
              C{c}
            </span>
          ))}

          {mapa.filas.map((f) => (
            <div key={`f${f}`} className="contents">
              <span className="flex items-center pr-1 text-[10px] font-bold text-muted-foreground">F{f}</span>
              {mapa.columnas.map((c) => {
                const p = mapa.porCelda.get(`${f}-${c}`);
                if (!p) return <span key={`${f}-${c}`} aria-hidden className="aspect-square" />;
                const n = nivel(p);
                const muerta = p.estado === "INACTIVA";
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onElegir(p.id)}
                    onMouseEnter={() => setActiva(p)}
                    onFocus={() => setActiva(p)}
                    onMouseLeave={() => setActiva((a) => (a?.id === p.id ? null : a))}
                    aria-label={`Planta ${p.codigo}: ${p.cosechas > 0 ? kg(p.pesoKg) : "sin cosechas"}`}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-lg text-[11px] font-bold tabular-nums transition-[transform,box-shadow] outline-none hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      n === 0 && "border border-dashed border-border bg-card text-muted-foreground",
                      muerta && "opacity-40",
                      activa?.id === p.id && "ring-2 ring-foreground/70",
                    )}
                    style={
                      n > 0
                        ? { backgroundColor: colorNivel(n), color: n >= 3 ? "var(--primary-foreground)" : "var(--foreground)" }
                        : undefined
                    }
                  >
                    {n > 0 ? kgCorto(p.pesoKg) : "·"}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Planta señalada (en vez de un tooltip: también funciona en celular) */}
      <div className="flex min-h-11 items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-xs">
        {activa ? (
          <p className="text-foreground">
            <span className="font-black">Planta {activa.codigo}</span>
            <span className="text-muted-foreground"> · Fila {activa.fila}, columna {activa.columna} · </span>
            {activa.cosechas > 0 ? (
              <>
                <span className="font-bold">{kg(activa.pesoKg)}</span> en {num(activa.cosechas)}{" "}
                {activa.cosechas === 1 ? "cosecha" : "cosechas"} · {num(activa.frutos)} frutos de{" "}
                {kgFruto(activa.pesoPromedioFrutoKg)} · última {fechaCorta(activa.ultimaCosecha)}
              </>
            ) : (
              <span className="text-muted-foreground">sin cosechas en el período</span>
            )}
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <MousePointerClick size={14} /> Pasa el mouse por una planta para ver sus datos; tócala para abrir su detalle.
          </p>
        )}
      </div>

      {/* Leyenda: escala en kg */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
        <span className="font-bold text-foreground">Peso cosechado</span>
        <div className="flex items-center gap-1">
          {INTENSIDAD.map((_, i) => (
            <span
              key={i}
              className="h-3 w-7 rounded-sm"
              style={{ backgroundColor: colorNivel(i + 1) }}
              title={`${kgCorto(tramo * i)} – ${kgCorto(tramo * (i + 1))} kg`}
            />
          ))}
        </div>
        <span className="tabular-nums">
          0 – {kgCorto(mapa.maximo)} kg
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-border bg-card" /> Sin cosechas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-muted opacity-40" /> Planta inactiva (atenuada)
        </span>
        {mapa.sinUbicar > 0 && <span>{mapa.sinUbicar} sin fila/columna no aparecen en el mapa.</span>}
      </div>
    </div>
  );
}
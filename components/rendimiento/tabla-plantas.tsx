"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { diferencia, kg, kgFruto, num, pct } from "@/lib/formato";
import { fechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { PlantaRendimiento } from "@/services/produccion";
import { Diferencia, EstadoPlanta } from "./piezas";

type Columna = keyof Pick<
  PlantaRendimiento,
  "codigo" | "cosechas" | "frutos" | "pesoKg" | "pesoPromedioFrutoKg" | "porcentajeDescarte" | "porcentajeCalidadBuena" | "vsPromedio" | "ultimaCosecha"
>;

const COLUMNAS: { id: Columna; texto: string; derecha?: boolean; ayuda?: string }[] = [
  { id: "codigo", texto: "Planta" },
  { id: "cosechas", texto: "Cosechas", derecha: true },
  { id: "frutos", texto: "Frutos", derecha: true },
  { id: "pesoKg", texto: "Peso", derecha: true },
  { id: "pesoPromedioFrutoKg", texto: "Peso por fruto", derecha: true },
  { id: "porcentajeDescarte", texto: "Descarte", derecha: true, ayuda: "Descartados sobre el total recogido" },
  { id: "porcentajeCalidadBuena", texto: "Calidad buena", derecha: true, ayuda: "Cosechas con calidad «Buena»" },
  { id: "vsPromedio", texto: "Vs. promedio", derecha: true, ayuda: "Peso de la planta frente al promedio del lote" },
  { id: "ultimaCosecha", texto: "Última cosecha", derecha: true },
];

/** Tabla comparativa de las plantas del lote. Se ordena al tocar una columna. */
export function TablaPlantas({
  plantas,
  onElegir,
}: {
  plantas: PlantaRendimiento[];
  onElegir: (id: number) => void;
}) {
  const [orden, setOrden] = useState<{ col: Columna; asc: boolean }>({ col: "pesoKg", asc: false });
  const [todas, setTodas] = useState(false);

  const filas = useMemo(() => {
    const lista = todas ? plantas : plantas.filter((p) => p.cosechas > 0);
    return [...lista].sort((a, b) => {
      const x = a[orden.col];
      const y = b[orden.col];
      if (x === y) return a.codigo.localeCompare(b.codigo);
      if (x === null) return 1; // los vacíos siempre al final
      if (y === null) return -1;
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return orden.asc ? r : -r;
    });
  }, [plantas, orden, todas]);

  const sinCosecha = plantas.filter((p) => p.cosechas === 0).length;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase">
            <tr>
              {COLUMNAS.map((c) => (
                <th key={c.id} className={cn("px-3 py-2.5 first:pl-5", c.derecha && "text-right")} title={c.ayuda}>
                  <button
                    type="button"
                    onClick={() => setOrden((o) => ({ col: c.id, asc: o.col === c.id ? !o.asc : c.id === "codigo" }))}
                    className={cn(
                      "inline-flex items-center gap-1 uppercase hover:text-foreground",
                      orden.col === c.id && "text-foreground",
                    )}
                  >
                    {c.texto}
                    {orden.col === c.id && (orden.asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                  </button>
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filas.map((p) => (
              <tr
                key={p.id}
                onClick={() => onElegir(p.id)}
                className="cursor-pointer transition-colors hover:bg-muted/50"
              >
                <td className="py-2.5 pr-3 pl-5">
                  <p className="font-bold text-foreground">{p.codigo}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] whitespace-nowrap text-muted-foreground">
                    {p.fila !== null && (
                      <span>
                        Fila {p.fila} · Col. {p.columna}
                      </span>
                    )}
                    <EstadoPlanta estado={p.estado} />
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{num(p.cosechas)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{num(p.frutos)}</td>
                <td className="px-3 py-2.5 text-right font-bold text-foreground tabular-nums">{kg(p.pesoKg)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{kgFruto(p.pesoPromedioFrutoKg)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.porcentajeDescarte)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.porcentajeCalidadBuena)}</td>
                <td className="px-3 py-2.5 text-right">
                  <Diferencia valor={p.vsPromedio} texto={diferencia(p.vsPromedio)} />
                </td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">
                  {fechaCorta(p.ultimaCosecha)}
                </td>
                <td className="pr-4 text-muted-foreground">
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sinCosecha > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <span>
            {todas
              ? `Incluye ${sinCosecha} ${sinCosecha === 1 ? "planta" : "plantas"} sin cosechas en el período.`
              : `${sinCosecha} ${sinCosecha === 1 ? "planta" : "plantas"} sin cosechas en el período no se muestran.`}
          </span>
          <button type="button" onClick={() => setTodas((t) => !t)} className="font-bold text-primary hover:underline">
            {todas ? "Ocultarlas" : "Ver todas"}
          </button>
        </div>
      )}
    </div>
  );
}

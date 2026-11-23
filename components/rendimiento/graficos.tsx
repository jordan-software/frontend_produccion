"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { kg, kgFruto, num } from "@/lib/formato";
import { mesCorto, mesesEntre } from "@/lib/fechas";
import type { PlantaRendimiento, ProduccionMes } from "@/services/produccion";
import { CajaTooltip } from "./piezas";

// Una sola serie: color de datos (--dato), ejes y rejilla en tonos recesivos.
const EJE = { fontSize: 11, fill: "var(--muted-foreground)" };
const REJILLA = "var(--border)";
const kgEje = (v: number) => new Intl.NumberFormat("es-EC", { maximumFractionDigits: 1 }).format(v);

/** Peso cosechado por planta (de mayor a menor), con el promedio del lote. */
export function GraficoPlantas({
  plantas,
  promedio,
  onElegir,
}: {
  plantas: PlantaRendimiento[];
  promedio: number | null;
  onElegir: (id: number) => void;
}) {
  const datos = plantas.filter((p) => p.cosechas > 0).slice(0, 20);
  return (
    <div className="h-72 w-full px-2 pt-4 pb-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 16, right: 16, left: 0, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={REJILLA} />
          <XAxis
            dataKey="codigo"
            tickFormatter={(c: string) => c.split("-").pop() ?? c}
            tick={EJE}
            tickLine={false}
            axisLine={{ stroke: REJILLA }}
            interval={0}
          />
          <YAxis tick={EJE} tickLine={false} axisLine={false} width={48} tickFormatter={kgEje} unit=" kg" />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const p = active ? (payload?.[0]?.payload as PlantaRendimiento | undefined) : undefined;
              if (!p) return null;
              return (
                <CajaTooltip
                  titulo={`Planta ${p.codigo}`}
                  filas={[
                    ["Peso cosechado", kg(p.pesoKg)],
                    ["Frutos", num(p.frutos)],
                    ["Peso por fruto", kgFruto(p.pesoPromedioFrutoKg)],
                    ["Cosechas", num(p.cosechas)],
                  ]}
                />
              );
            }}
          />
          {promedio !== null && (
            <ReferenceLine
              y={promedio}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              label={{ value: `Promedio ${kg(promedio)}`, position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }}
            />
          )}
          <Bar
            dataKey="pesoKg"
            fill="var(--dato)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            className="cursor-pointer"
            onClick={(d) => {
              const id = (d as unknown as { payload?: PlantaRendimiento }).payload?.id;
              if (id) onElegir(id);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Peso cosechado por mes en el período (los meses sin cosecha aparecen en 0). */
export function GraficoMeses({ meses, desde, hasta }: { meses: ProduccionMes[]; desde: string; hasta: string }) {
  const porMes = new Map(meses.map((m) => [m.mes, m]));
  const datos = mesesEntre(desde, hasta).map(
    (mes) => porMes.get(mes) ?? { mes, cosechas: 0, frutos: 0, pesoKg: 0, descartados: 0 },
  );
  return (
    <div className="h-64 w-full px-2 pt-4 pb-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={REJILLA} />
          <XAxis
            dataKey="mes"
            tickFormatter={mesCorto}
            tick={EJE}
            tickLine={false}
            axisLine={{ stroke: REJILLA }}
            minTickGap={8}
          />
          <YAxis tick={EJE} tickLine={false} axisLine={false} width={48} tickFormatter={kgEje} unit=" kg" />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const m = active ? (payload?.[0]?.payload as ProduccionMes | undefined) : undefined;
              if (!m) return null;
              return (
                <CajaTooltip
                  titulo={mesCorto(m.mes)}
                  filas={[
                    ["Peso cosechado", kg(m.pesoKg)],
                    ["Frutos", num(m.frutos)],
                    ["Descartados", num(m.descartados)],
                    ["Cosechas", num(m.cosechas)],
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="pesoKg" fill="var(--dato)" radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
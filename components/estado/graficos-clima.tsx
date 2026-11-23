"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fechaCorta } from "@/lib/fechas";
import type { Sensor } from "@/services/produccion";
import { CajaTooltip } from "../rendimiento/piezas";

const EJE = { fontSize: 11, fill: "var(--muted-foreground)" };
const REJILLA = "var(--border)";
const es = (v: number) => new Intl.NumberFormat("es-EC", { maximumFractionDigits: 1 }).format(v);
const diaCorto = (d: string) => fechaCorta(d).replace(/ \d{4}$/, "");

/**
 * Un sensor por gráfico (nunca dos ejes): promedio diario (línea) y franja
 * mínimo–máximo del día; líneas punteadas = umbral de alerta del sensor
 * (el que configura Monitoreo ambiental; no es el rango óptimo del cultivo).
 */
export function GraficoSensor({ sensor }: { sensor: Sensor }) {
  const unidad = sensor.unidad ?? "";
  const datos = sensor.porDia.map((d) => ({ ...d, rango: [d.minimo, d.maximo] as [number, number] }));
  const valores = sensor.porDia.flatMap((d) => [d.minimo, d.maximo]);
  const limites = [sensor.umbralMin, sensor.umbralMax].filter((v): v is number => v !== null);
  const min = Math.floor(Math.min(...valores, ...limites) - 2);
  const max = Math.ceil(Math.max(...valores, ...limites) + 2);

  return (
    <div className="h-60 w-full px-2 pt-4 pb-2">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={datos} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={REJILLA} />
          <XAxis dataKey="dia" tickFormatter={diaCorto} tick={EJE} tickLine={false} axisLine={{ stroke: REJILLA }} minTickGap={24} />
          <YAxis domain={[min, max]} tick={EJE} tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => `${es(v)} ${unidad}`} />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as Sensor["porDia"][number] | undefined) : undefined;
              if (!d) return null;
              return (
                <CajaTooltip
                  titulo={fechaCorta(d.dia)}
                  filas={[
                    ["Promedio", `${es(d.promedio)} ${unidad}`],
                    ["Mínimo", `${es(d.minimo)} ${unidad}`],
                    ["Máximo", `${es(d.maximo)} ${unidad}`],
                  ]}
                />
              );
            }}
          />
          {sensor.umbralMax !== null && (
            <ReferenceLine
              y={sensor.umbralMax}
              stroke="var(--destructive)"
              strokeDasharray="4 4"
              label={{ value: `Máx. ${es(sensor.umbralMax)} ${unidad}`, position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }}
            />
          )}
          {sensor.umbralMin !== null && (
            <ReferenceLine
              y={sensor.umbralMin}
              stroke="var(--info)"
              strokeDasharray="4 4"
              label={{ value: `Mín. ${es(sensor.umbralMin)} ${unidad}`, position: "insideBottomRight", fontSize: 11, fill: "var(--muted-foreground)" }}
            />
          )}
          <Area dataKey="rango" stroke="none" fill="var(--dato)" fillOpacity={0.18} isAnimationActive={false} />
          <Line dataKey="promedio" stroke="var(--dato)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
"use client";

import Link from "next/link";
import { Apple, ArrowLeft, Percent, Scale, Sprout, TreeDeciduous } from "lucide-react";
import { BotonReporte } from "@/components/reportes/boton-reporte";
import { Cargando, ErrorCarga, Vacio, claseBotonSecundario, useCarga } from "@/components/ui";
import { fechaCorta } from "@/lib/fechas";
import { diferencia, kg, kgFruto, num, pct } from "@/lib/formato";
import { produccion } from "@/services/produccion";
import { BarraFiltros } from "./barra-filtros";
import { useFiltrosUrl } from "./filtros";
import { GraficoMeses } from "./graficos";
import { Diferencia, EstadoPlanta, EstadoRegistro, Indicador, Seccion } from "./piezas";

/** Diferencia en % frente al promedio del lote (null si no se puede comparar). */
const frente = (valor: number | null, promedio: number | null) =>
  valor === null || !promedio ? null : Math.round(((valor - promedio) / promedio) * 1000) / 10;

/** HU02 – Detalle del rendimiento de una planta. */
export function DetallePlanta({ id }: { id: number }) {
  const { periodo, filtro, cambiar, query } = useFiltrosUrl();
  const datos = useCarga(() => produccion.rendimientoPlanta(id, filtro), [id, filtro]);
  const volver = `/rendimiento?${query}`;

  if (datos.error) return <ErrorCarga mensaje={datos.error} onReintentar={datos.recargar} />;
  const r = datos.datos;
  if (!r) return <Cargando texto="Cargando la planta…" />;

  const { resumen, promedioLote: prom } = r;
  const vsPeso = frente(resumen.pesoKg, prom.pesoKgPorPlanta);
  const vsFruto = frente(resumen.pesoPromedioFrutoKg, prom.pesoPromedioFrutoKg);

  return (
    <div className={datos.cargando ? "space-y-6 opacity-60 transition-opacity" : "space-y-6 transition-opacity"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <TreeDeciduous size={24} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-muted-foreground uppercase">
              {r.planta.terreno} · {r.planta.lote.codigo} · {r.planta.lote.nombre}
            </p>
            <h1 className="text-2xl font-black tracking-tight text-foreground">Planta {r.planta.codigo}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {r.planta.fila !== null && (
                <span>
                  Fila {r.planta.fila} · Columna {r.planta.columna}
                </span>
              )}
              {r.planta.fechaSiembra && <span>· Sembrada el {fechaCorta(r.planta.fechaSiembra)}</span>}
              <EstadoPlanta estado={r.planta.estado} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BotonReporte plantaId={r.planta.id} filtro={filtro} />
          <Link href={volver} className={claseBotonSecundario}>
            <ArrowLeft size={15} /> Volver al lote
          </Link>
        </div>
      </div>

      <BarraFiltros periodo={periodo} filtro={filtro} cambiar={cambiar} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          titulo="Peso cosechado"
          valor={kg(resumen.pesoKg)}
          detalle={
            <>
              <Diferencia valor={vsPeso} texto={diferencia(vsPeso)} /> frente al promedio del lote ({kg(prom.pesoKgPorPlanta)})
            </>
          }
          icono={<Scale size={18} />}
        />
        <Indicador
          titulo="Frutos cosechados"
          valor={num(resumen.frutos)}
          detalle={`${num(resumen.cosechas)} ${resumen.cosechas === 1 ? "cosecha" : "cosechas"} · última ${fechaCorta(resumen.ultimaCosecha)}`}
          icono={<Apple size={18} />}
        />
        <Indicador
          titulo="Peso promedio por fruto"
          valor={kgFruto(resumen.pesoPromedioFrutoKg)}
          detalle={
            <>
              <Diferencia valor={vsFruto} texto={diferencia(vsFruto)} /> frente al lote ({kgFruto(prom.pesoPromedioFrutoKg)})
            </>
          }
          icono={<Sprout size={18} />}
        />
        <Indicador
          titulo="Descarte"
          valor={pct(resumen.porcentajeDescarte)}
          detalle={`${num(resumen.descartados)} frutos descartados · lote ${pct(prom.porcentajeDescarte)}`}
          icono={<Percent size={18} />}
        />
      </div>

      {resumen.cosechas === 0 ? (
        <Vacio
          icono={<Scale size={22} />}
          titulo="Sin cosechas en este período"
          texto="Esta planta no tiene cosechas registradas en el período elegido."
        />
      ) : (
        <>
          <Seccion titulo="Producción por mes" descripcion="Peso cosechado de la planta.">
            <GraficoMeses meses={r.porMes} desde={r.periodo.desde} hasta={r.periodo.hasta} />
          </Seccion>

          <Seccion titulo="Cosechas registradas" descripcion="De la más reciente a la más antigua.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase">
                  <tr>
                    <th className="py-2.5 pr-3 pl-5">Fecha</th>
                    <th className="px-3 py-2.5 text-right">Frutos</th>
                    <th className="px-3 py-2.5 text-right">Peso</th>
                    <th className="px-3 py-2.5 text-right">Descartados</th>
                    <th className="px-3 py-2.5">Madurez</th>
                    <th className="px-3 py-2.5">Calidad</th>
                    <th className="px-3 py-2.5">Registró</th>
                    <th className="px-3 py-2.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {r.cosechas.map((c) => (
                    <tr key={c.id} className="align-top">
                      <td className="py-2.5 pr-3 pl-5 whitespace-nowrap">
                        <p className="font-bold text-foreground">{fechaCorta(c.fecha)}</p>
                        <p className="text-[11px] text-muted-foreground">Tarea #{c.tareaId}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{num(c.frutos)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-foreground tabular-nums">{kg(c.pesoKg)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{num(c.descartados)}</td>
                      <td className="px-3 py-2.5">{c.madurez ?? "—"}</td>
                      <td className="px-3 py-2.5">{c.calidad ?? "—"}</td>
                      <td className="px-3 py-2.5">
                        <p className="text-foreground">{c.estudiante ?? "—"}</p>
                        {c.observaciones && (
                          <p className="max-w-64 text-[11px] text-muted-foreground">{c.observaciones}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <EstadoRegistro estado={c.estado} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </>
      )}
    </div>
  );
}
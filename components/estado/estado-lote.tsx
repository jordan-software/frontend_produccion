"use client";

import { useEffect } from "react";
import {
  Bug,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FlaskConical,
  Info,
  Package,
  Sprout,
  Thermometer,
  Trees,
  WifiOff,
} from "lucide-react";
import { BotonReporte } from "@/components/reportes/boton-reporte";
import { Cargando, ErrorCarga, Vacio, useCarga } from "@/components/ui";
import { fechaCorta } from "@/lib/fechas";
import { kg, kgFruto, num } from "@/lib/formato";
import { estado as api, produccion } from "@/services/produccion";
import { BarraFiltros } from "../rendimiento/barra-filtros";
import { useFiltrosUrl } from "../rendimiento/filtros";
import { EstadoPlanta, Indicador, Seccion } from "../rendimiento/piezas";
import { GraficoSensor } from "./graficos-clima";
import { EstadoAfectacion, EtiquetaNivel, NIVEL, RESULTADO, textoSeveridad } from "./piezas-estado";

const es = (v: number | null, d = 1) =>
  v === null ? "—" : new Intl.NumberFormat("es-EC", { maximumFractionDigits: d }).format(v);

/** «10 en producción», «14 activas», «1 enferma»… */
const ESTADO_PLURAL: Record<string, [string, string]> = {
  EN_PRODUCCION: ["en producción", "en producción"],
  ACTIVA: ["activa", "activas"],
  ENFERMA: ["enferma", "enfermas"],
  INACTIVA: ["inactiva", "inactivas"],
};
const textoEstado = (e: string, n: number) => {
  const [uno, varios] = ESTADO_PLURAL[e] ?? [e.toLowerCase(), e.toLowerCase()];
  return `${n} ${n === 1 ? uno : varios}`;
};

const CATEGORIA: Record<string, string> = {
  FERTILIZANTE: "Fertilizante",
  ABONO: "Abono",
  PLAGUICIDA: "Plaguicida",
  HERRAMIENTA: "Herramienta",
  OTRO: "Otro",
};

/**
 * HU04 – Estado del cultivo de un lote: situaciones que requieren atención,
 * plantas, sanidad (Fitosanitario), condiciones ambientales (Monitoreo) e
 * insumos aplicados (Gestión agronómica), junto al rendimiento del período.
 */
export function EstadoLoteVista() {
  const { lote, periodo, filtro, cambiar } = useFiltrosUrl();
  const terrenos = useCarga(() => produccion.lotes(), []);

  // Sin lote en la URL: el primero que tenga cosechas (o el primero de la lista).
  useEffect(() => {
    if (lote || !terrenos.datos) return;
    const lotes = terrenos.datos.flatMap((t) => t.lotes);
    const inicial = lotes.find((l) => l.cosechas > 0) ?? lotes[0];
    if (inicial) cambiar({ lote: String(inicial.id) });
  }, [lote, terrenos.datos, cambiar]);

  const datos = useCarga(() => (lote ? api.lote(lote, filtro) : Promise.resolve(null)), [lote, filtro]);

  if (terrenos.error) return <ErrorCarga mensaje={terrenos.error} onReintentar={terrenos.recargar} />;
  if (!terrenos.datos) return <Cargando texto="Cargando lotes…" />;
  if (terrenos.datos.length === 0)
    return <Vacio icono={<Trees size={22} />} titulo="No hay lotes registrados" texto="Los lotes se crean en Gestión agronómica." />;

  const r = datos.datos;
  const temp = r?.clima?.sensores.find((s) => s.tipo === "TEMPERATURA");
  const sensoresConSerie = r?.clima?.sensores.filter((s) => s.porDia.length > 0) ?? [];
  const tratamientos =
    r?.sanidad.afectaciones.flatMap((a) =>
      a.tratamientos.map((t) => ({ ...t, planta: a.planta.codigo, afectacion: a.nombre })),
    ) ?? [];

  return (
    <div className="space-y-6">
      <BarraFiltros terrenos={terrenos.datos} lote={lote} periodo={periodo} filtro={filtro} cambiar={cambiar} />

      {datos.error && <ErrorCarga mensaje={datos.error} onReintentar={datos.recargar} />}
      {!r && !datos.error && <Cargando texto="Consultando el estado del cultivo…" />}

      {r && (
        <div className={datos.cargando ? "space-y-6 opacity-60 transition-opacity" : "space-y-6 transition-opacity"}>
          {/* Encabezado del lote + botón de reporte (HU05) */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-muted-foreground uppercase">
                {r.lote.terreno.codigo} · {r.lote.terreno.nombre}
              </p>
              <h2 className="text-xl font-black tracking-tight text-foreground">
                {r.lote.codigo} · {r.lote.nombre}
              </h2>
              <p className="text-sm text-muted-foreground">
                {fechaCorta(r.periodo.desde)} – {fechaCorta(r.periodo.hasta)}
              </p>
            </div>
            {lote && <BotonReporte loteId={lote} terrenoId={r.lote.terreno.id} filtro={filtro} />}
          </div>

          {/* ---------------------------------------------------- indicadores */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador
              titulo="Plantas del lote"
              valor={num(r.plantas.total)}
              detalle={
                Object.entries(r.plantas.porEstado)
                  .map(([e, n]) => textoEstado(e, n))
                  .join(" · ") || "Sin plantas registradas"
              }
              icono={<Trees size={18} />}
            />
            <Indicador
              titulo="Afectaciones activas"
              valor={num(r.sanidad.activas)}
              detalle={`${r.sanidad.plantasAfectadas} ${r.sanidad.plantasAfectadas === 1 ? "planta afectada" : "plantas afectadas"} en el período · ${r.sanidad.controladas} ${r.sanidad.controladas === 1 ? "controlada" : "controladas"}`}
              icono={<Bug size={18} />}
            />
            <Indicador
              titulo="Temperatura promedio"
              valor={temp ? `${es(temp.promedio)} °C` : "—"}
              detalle={
                temp
                  ? `${temp.diasFueraDeRango} ${temp.diasFueraDeRango === 1 ? "día" : "días"} fuera del umbral de alerta`
                  : "El lote no tiene estación de monitoreo"
              }
              icono={<Thermometer size={18} />}
            />
            <Indicador
              titulo="Insumos aplicados"
              valor={num(r.insumos.length)}
              detalle={`${r.insumos.reduce((s, i) => s + i.tareas, 0)} usos en tareas · ${tratamientos.length} tratamientos fitosanitarios`}
              icono={<Package size={18} />}
            />
          </div>

          {/* ---------------------------------------------------- alertas */}
          <Seccion titulo="Situaciones que requieren atención" descripcion="Ordenadas de mayor a menor prioridad.">
            {r.alertas.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                <CheckCircle2 size={18} className="text-primary" /> No hay situaciones que requieran atención en este período.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {r.alertas.map((a, i) => {
                  const Icono = NIVEL[a.nivel].icono;
                  return (
                    <li key={i} className={`flex items-start gap-3 border-l-4 px-5 py-3.5 ${NIVEL[a.nivel].borde}`}>
                      <Icono size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-foreground">{a.titulo}</p>
                        <p className="text-xs text-muted-foreground">{a.detalle}</p>
                      </div>
                      <EtiquetaNivel nivel={a.nivel} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Seccion>

          {/* ---------------------------------------------------- sanidad */}
          <div className="grid gap-6 lg:grid-cols-5">
            <Seccion
              className="lg:col-span-3"
              titulo="Sanidad de las plantas"
              descripcion="Enfermedades y plagas registradas en Fitosanitario durante el período."
            >
              {r.sanidad.afectaciones.length === 0 ? (
                <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                  <CheckCircle2 size={18} className="text-primary" /> Sin enfermedades ni plagas registradas en el período.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {r.sanidad.afectaciones.map((a) => (
                    <li key={a.id} className="space-y-2 px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">
                            {a.nombre}{" "}
                            <span className="font-semibold text-muted-foreground">
                              · {a.tipo === "PLAGA" ? "plaga" : "enfermedad"}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Planta {a.planta.codigo}
                            {a.planta.fila !== null && ` (fila ${a.planta.fila}, columna ${a.planta.columna})`} · detectada el{" "}
                            {fechaCorta(a.fechaDeteccion)} como {textoSeveridad(a.severidadInicial).toLowerCase()}
                            {a.fechaCierre && ` · cerrada el ${fechaCorta(a.fechaCierre)}`}
                          </p>
                        </div>
                        <EstadoAfectacion a={a} />
                      </div>
                      {a.observacion && <p className="text-xs text-foreground">«{a.observacion}»</p>}
                      {(a.tratamientos.length > 0 || a.seguimientos.length > 0) && (
                        <ol className="space-y-1 border-l-2 border-border pl-3 text-xs text-muted-foreground">
                          {[
                            ...a.tratamientos.map((t) => ({
                              fecha: t.fecha,
                              texto: `Tratamiento: ${t.insumo ?? t.producto ?? "sin insumo"}${t.dosis !== null ? ` (${es(t.dosis, 2)} ${t.unidad ?? ""})` : ""}`,
                            })),
                            ...a.seguimientos.map((s) => ({
                              fecha: s.fecha,
                              texto: `Seguimiento: ${s.resultado ? RESULTADO[s.resultado] ?? s.resultado : "—"}${s.severidad ? ` · ${textoSeveridad(s.severidad).toLowerCase()}` : ""}${s.observacion ? ` — ${s.observacion}` : ""}`,
                            })),
                          ]
                            .sort((x, y) => x.fecha.localeCompare(y.fecha))
                            .map((e, i) => (
                              <li key={i}>
                                <span className="font-bold text-foreground">{fechaCorta(e.fecha)}</span> · {e.texto}
                              </li>
                            ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Seccion>

            <Seccion
              className="lg:col-span-2"
              titulo="Rendimiento según la sanidad"
              descripcion="Peso promedio por planta en el período (solo plantas con cosechas)."
            >
              <div className="grid grid-cols-2 gap-px bg-border">
                {(
                  [
                    ["Con afectaciones", r.sanidad.comparacion.afectadas, <Bug key="b" size={16} />],
                    ["Sanas", r.sanidad.comparacion.sanas, <Sprout key="s" size={16} />],
                  ] as const
                ).map(([titulo, g, icono]) => (
                  <div key={titulo} className="bg-card p-5">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                      {icono} {titulo}
                    </p>
                    <p className="mt-2 text-2xl font-black text-foreground tabular-nums">{kg(g.pesoKgPromedio)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {g.plantas} {g.plantas === 1 ? "planta" : "plantas"} · {kgFruto(g.pesoPromedioFrutoKg)} por fruto
                    </p>
                  </div>
                ))}
              </div>
              <p className="flex items-start gap-2 border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
                <Info size={13} className="mt-0.5 shrink-0" />
                Muestra los datos uno al lado del otro para el análisis del docente; no indica por sí solo la causa de la
                diferencia.
              </p>
            </Seccion>
          </div>

          {/* ---------------------------------------------------- clima */}
          <Seccion
            titulo="Condiciones ambientales"
            descripcion={
              r.clima
                ? `${r.clima.estaciones.map((e) => e.nombre).join(", ")} · Monitoreo ambiental`
                : "Monitoreo ambiental"
            }
          >
            {!r.clima ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                <WifiOff size={18} /> Este lote no tiene una estación de monitoreo instalada.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                  {r.clima.sensores.map((s) => (
                    <div key={s.id} className="bg-card px-5 py-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        {s.tipo === "TEMPERATURA" ? <Thermometer size={14} /> : s.tipo === "HUMEDAD" ? <Droplets size={14} /> : <FlaskConical size={14} />}
                        {s.nombre}
                      </p>
                      <p className="mt-1 text-xl font-black text-foreground tabular-nums">
                        {es(s.promedio)} {s.unidad}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mín. {es(s.minimo)} · máx. {es(s.maximo)} · umbral de alerta {es(s.umbralMin)}–{es(s.umbralMax)}
                      </p>
                      <p className={`mt-1 text-xs font-bold ${s.diasFueraDeRango > 0 ? "text-destructive" : "text-primary"}`}>
                        {s.diasFueraDeRango > 0
                          ? `▲ ${s.diasFueraDeRango} ${s.diasFueraDeRango === 1 ? "día" : "días"} fuera del umbral (${s.lecturasFueraDeRango} lecturas)`
                          : "✓ Siempre dentro del umbral"}
                      </p>
                    </div>
                  ))}
                </div>
                <div className={`grid gap-2 ${sensoresConSerie.length > 1 ? "lg:grid-cols-2" : ""}`}>
                  {sensoresConSerie.map((s) => (
                    <div key={s.id}>
                      <p className="px-5 pt-3 text-xs font-bold text-foreground">
                        {s.nombre} por día{" "}
                        <span className="font-normal text-muted-foreground">· línea = promedio, franja = mínimo y máximo</span>
                      </p>
                      <GraficoSensor sensor={s} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Seccion>

          {/* ---------------------------------------------------- insumos y actividades */}
          <div className="grid gap-6 lg:grid-cols-5">
            <Seccion
              className="lg:col-span-3"
              titulo="Manejo aplicado: insumos"
              descripcion="Insumos usados en las tareas del lote y en los tratamientos fitosanitarios del período."
            >
              {r.insumos.length === 0 && tratamientos.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">No se registraron insumos en el período.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="border-b border-border bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase">
                      <tr>
                        <th className="py-2.5 pr-3 pl-5">Insumo</th>
                        <th className="px-3 py-2.5 text-right">Cantidad</th>
                        <th className="px-3 py-2.5">Uso</th>
                        <th className="px-3 py-2.5 text-right">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {r.insumos.map((i) => (
                        <tr key={`i${i.id}`}>
                          <td className="py-2.5 pr-3 pl-5">
                            <p className="font-bold text-foreground">{i.nombre}</p>
                            <p className="text-[11px] text-muted-foreground">{CATEGORIA[i.categoria] ?? i.categoria}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                            {es(i.cantidad, 2)} {i.unidad}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {i.actividades} · {i.tareas} {i.tareas === 1 ? "tarea" : "tareas"}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">
                            {i.primera === i.ultima ? fechaCorta(i.ultima) : `${fechaCorta(i.primera)} – ${fechaCorta(i.ultima)}`}
                          </td>
                        </tr>
                      ))}
                      {tratamientos.map((t, k) => (
                        <tr key={`t${k}`}>
                          <td className="py-2.5 pr-3 pl-5">
                            <p className="font-bold text-foreground">{t.insumo ?? t.producto ?? "—"}</p>
                            <p className="text-[11px] text-muted-foreground">Tratamiento fitosanitario</p>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {t.dosis !== null ? `${es(t.dosis, 2)} ${t.unidad ?? ""}` : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {t.afectacion} · planta {t.planta}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">{fechaCorta(t.fecha)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Seccion>

            <Seccion
              className="lg:col-span-2"
              titulo="Actividades registradas"
              descripcion="Etapas del ciclo registradas por los estudiantes en el período."
            >
              {r.actividades.length === 0 ? (
                <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                  <CalendarDays size={18} /> Sin actividades registradas en el período.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {r.actividades.map((a) => (
                    <li key={a.tipo} className="flex items-center gap-3 px-5 py-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <ClipboardList size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-foreground">{a.tipo}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.registros} {a.registros === 1 ? "registro" : "registros"}
                          {a.plantas > 0 && ` · ${a.plantas} ${a.plantas === 1 ? "planta" : "plantas"}`}
                          {a.deTodoElLote > 0 && ` · ${a.deTodoElLote} de todo el lote`}
                        </p>
                      </div>
                      <span className="text-xs whitespace-nowrap text-muted-foreground">{fechaCorta(a.ultima)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {Object.keys(r.plantas.porEstado).length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-border px-5 py-3">
                  {Object.entries(r.plantas.porEstado).map(([e, n]) => (
                    <span key={e} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <EstadoPlanta estado={e} /> {n}
                    </span>
                  ))}
                </div>
              )}
            </Seccion>
          </div>
        </div>
      )}
    </div>
  );
}
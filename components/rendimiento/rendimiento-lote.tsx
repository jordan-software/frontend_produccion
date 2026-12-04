"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Apple, CalendarDays, Info, Scale, Sprout, Trees } from "lucide-react";
import { BotonReporte } from "@/components/reportes/boton-reporte";
import { Cargando, ErrorCarga, Vacio, useCarga } from "@/components/ui";
import { fechaCorta } from "@/lib/fechas";
import { kg, kgFruto, num, pct } from "@/lib/formato";
import { produccion } from "@/services/produccion";
import { BarraFiltros } from "./barra-filtros";
import { useFiltrosUrl } from "./filtros";
import { GraficoMeses /*, GraficoPlantas */ } from "./graficos";
import { MapaRendimiento } from "./mapa-rendimiento";
import { Indicador, Seccion } from "./piezas";
import { TablaPlantas } from "./tabla-plantas";

/** HU02 – Rendimiento de un lote y comparación entre sus plantas. */
export function RendimientoLote() {
  const router = useRouter();
  const { lote, periodo, filtro, cambiar, query } = useFiltrosUrl();
  const terrenos = useCarga(() => produccion.lotes(), []);

  // Sin lote en la URL: el primero que tenga cosechas (o el primero de la lista).
  useEffect(() => {
    if (lote || !terrenos.datos) return;
    const lotes = terrenos.datos.flatMap((t) => t.lotes);
    const inicial = lotes.find((l) => l.cosechas > 0) ?? lotes[0];
    if (inicial) cambiar({ lote: String(inicial.id) });
  }, [lote, terrenos.datos, cambiar]);

  const datos = useCarga(
    () => (lote ? produccion.rendimientoLote(lote, filtro) : Promise.resolve(null)),
    [lote, filtro],
  );

  const abrirPlanta = (id: number) => router.push(`/rendimiento/planta/${id}?${query}`);

  if (terrenos.error) return <ErrorCarga mensaje={terrenos.error} onReintentar={terrenos.recargar} />;
  if (!terrenos.datos) return <Cargando texto="Cargando lotes…" />;
  if (terrenos.datos.length === 0)
    return <Vacio icono={<Trees size={22} />} titulo="No hay lotes registrados" texto="Los lotes se crean en Gestión agronómica." />;

  const r = datos.datos;

  return (
    <div className="space-y-6">
      <BarraFiltros terrenos={terrenos.datos} lote={lote} periodo={periodo} filtro={filtro} cambiar={cambiar} />

      {datos.error && <ErrorCarga mensaje={datos.error} onReintentar={datos.recargar} />}
      {!r && !datos.error && <Cargando texto="Calculando el rendimiento…" />}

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
                {r.periodo.soloValidados ? " · solo cosechas validadas" : " · cosechas registradas y validadas"}
              </p>
            </div>
            {lote && <BotonReporte loteId={lote} terrenoId={r.lote.terreno.id} filtro={filtro} />}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador
              titulo="Peso cosechado"
              valor={kg(r.resumen.pesoKg)}
              detalle={`${num(r.resumen.cosechas)} ${r.resumen.cosechas === 1 ? "cosecha" : "cosechas"} · última ${fechaCorta(r.resumen.ultimaCosecha)}`}
              icono={<Scale size={18} />}
            />
            <Indicador
              titulo="Frutos cosechados"
              valor={num(r.resumen.frutos)}
              detalle={`${num(r.resumen.descartados)} descartados (${pct(r.resumen.porcentajeDescarte)})`}
              icono={<Apple size={18} />}
            />
            <Indicador
              titulo="Peso promedio por fruto"
              valor={kgFruto(r.resumen.pesoPromedioFrutoKg)}
              detalle={`Calidad buena en ${pct(r.resumen.porcentajeCalidadBuena)} de las cosechas`}
              icono={<Sprout size={18} />}
            />
            <Indicador
              titulo="Promedio por planta"
              valor={kg(r.resumen.promedioPorPlantaKg)}
              detalle={`${r.resumen.plantasConCosecha} de ${r.resumen.totalPlantas} plantas con cosechas`}
              icono={<Trees size={18} />}
            />
          </div>

          {r.sinPlanta && (
            <div className="flex items-start gap-3 rounded-2xl border border-info/30 bg-info/5 px-5 py-4 text-sm">
              <Info size={18} className="mt-0.5 shrink-0 text-info" />
              <p className="text-foreground">
                <span className="font-bold">
                  {num(r.sinPlanta.cosechas)} {r.sinPlanta.cosechas === 1 ? "cosecha se registró" : "cosechas se registraron"} para
                  todo el lote
                </span>{" "}
                ({kg(r.sinPlanta.pesoKg)}, {num(r.sinPlanta.frutos)} frutos). Cuentan en el total del lote, pero no se
                pueden repartir entre las plantas. Para medir cada planta, planifica la cosecha con las plantas marcadas.
              </p>
            </div>
          )}

          {r.resumen.cosechas === 0 ? (
            <Vacio
              icono={<CalendarDays size={22} />}
              titulo="Sin cosechas en este período"
              texto={
                r.periodo.soloValidados
                  ? "No hay cosechas validadas. Quita el filtro «Solo validados» o elige otro período."
                  : "Los estudiantes aún no han registrado cosechas de este lote en el período elegido."
              }
            />
          ) : (
            <>
              <div className="grid gap-6 xl:grid-cols-5">
                {/* Opción A: mapa de rendimiento (activa) */}
                <Seccion
                  className="xl:col-span-3"
                  titulo="Mapa de rendimiento"
                  descripcion="El lote visto desde arriba: cada cuadro es una planta, más oscuro = más kg cosechados."
                >
                  <MapaRendimiento plantas={r.plantas} onElegir={abrirPlanta} />
                </Seccion>

                {/* Opción B: barras por planta. Para verla: comenta la Opción A, quita el comentario
                    de este bloque y de «GraficoPlantas» en el import de ./graficos.
                <Seccion
                  className="xl:col-span-3"
                  titulo="Peso cosechado por planta"
                  descripcion="De mayor a menor. Toca una barra para ver la planta."
                >
                  {r.resumen.plantasConCosecha > 0 ? (
                    <GraficoPlantas plantas={r.plantas} promedio={r.resumen.promedioPorPlantaKg} onElegir={abrirPlanta} />
                  ) : (
                    <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                      Las cosechas de este período se registraron para todo el lote, sin planta.
                    </p>
                  )}
                </Seccion>
                */}

                <Seccion className="xl:col-span-2" titulo="Producción por mes" descripcion="Peso cosechado en el lote.">
                  <GraficoMeses meses={r.porMes} desde={r.periodo.desde} hasta={r.periodo.hasta} />
                </Seccion>
              </div>

              {r.resumen.plantasConCosecha > 0 && (
                <Seccion titulo="Comparación entre plantas" descripcion="Toca una fila para ver el detalle de la planta.">
                  <TablaPlantas plantas={r.plantas} onElegir={abrirPlanta} />
                </Seccion>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
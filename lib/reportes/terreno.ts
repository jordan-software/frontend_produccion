import { fechaCorta, mesCorto, mesesEntre } from "@/lib/fechas";
import { diferencia, kg, kgFruto, num, pct } from "@/lib/formato";
import type { NivelAlerta } from "@/services/produccion";
import { NOTA_ANALISIS, textoCosechasIncluidas, textoEstadoPlanta, textoNivel, type DatosReporteTerreno, type LoteDelTerreno } from "./datos";
import {
  FMT_DIF,
  FMT_ENTERO,
  FMT_FECHA,
  FMT_KG,
  FMT_KG3,
  FMT_PCT,
  aBlob,
  fecha,
  hojaGraficos,
  hojaResumen,
  hojaTabla,
  type Columna,
} from "./excel-base";
import { graficoLotes, graficoMeses } from "./graficos";
import { DocumentoPdf, OPC_PDF } from "./pdf-base";

/**
 * HU05 – Reporte general del terreno: compara la producción y el rendimiento de
 * todos sus lotes, la producción por mes del terreno y el estado de cada lote.
 */

const NOTA_TERRENO =
  "Los lotes se comparan por su promedio por planta (peso cosechado ÷ plantas con cosechas), porque no tienen el mismo número de plantas. El total del terreno incluye las cosechas registradas para todo un lote, sin planta.";

/** «EN_PRODUCCION» → «En producción»; otros valores se muestran legibles. */
const legible = (s: string | null | undefined) => {
  if (!s) return "—";
  const t = s.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const nombreLote = (l: LoteDelTerreno) => `${l.rendimiento.lote.codigo} · ${l.rendimiento.lote.nombre}`;
const ORDEN: NivelAlerta[] = ["CRITICO", "ALTO", "MEDIO"];

function mesesCompletos(d: DatosReporteTerreno) {
  const porMes = new Map(d.porMes.map((m) => [m.mes, m.pesoKg]));
  return mesesEntre(d.periodo.desde, d.periodo.hasta).map((mes) => ({ mes, pesoKg: porMes.get(mes) ?? 0 }));
}

const graficoDeLotes = (d: DatosReporteTerreno, opciones = {}) =>
  graficoLotes(
    d.lotes.map((l) => ({
      codigo: l.rendimiento.lote.codigo,
      promedioPlantaKg: l.rendimiento.resumen.promedioPorPlantaKg,
      pesoKg: l.rendimiento.resumen.pesoKg,
    })),
    d.total.promedioPorPlantaKg,
    `${d.terreno.codigo} · ${d.terreno.nombre}`,
    opciones,
  );

/** Situaciones que requieren atención de todos los lotes, de mayor a menor prioridad. */
const alertasDelTerreno = (d: DatosReporteTerreno) =>
  d.lotes
    .flatMap((l) => (l.estado?.alertas ?? []).map((a) => ({ lote: l.rendimiento.lote.codigo, ...a })))
    .sort((a, b) => ORDEN.indexOf(a.nivel) - ORDEN.indexOf(b.nivel));

const plantasPorEstado = (l: LoteDelTerreno) =>
  l.estado
    ? Object.entries(l.estado.plantas.porEstado)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${v} ${textoEstadoPlanta(k).toLowerCase()}${v !== 1 && k !== "EN_PRODUCCION" ? "s" : ""}`)
        .join(", ")
    : "—";

// ------------------------------------------------------------------ PDF

export async function generarPdfTerreno(d: DatosReporteTerreno): Promise<Blob> {
  const t = d.total;
  const pdf = await DocumentoPdf.crear({
    titulo: "Reporte general del terreno",
    lineas: [
      `${d.terreno.codigo} · ${d.terreno.nombre}  —  ${t.lotes} ${t.lotes === 1 ? "lote" : "lotes"}, ${num(t.plantas)} plantas`,
      `Período: ${fechaCorta(d.periodo.desde)} – ${fechaCorta(d.periodo.hasta)} · ${textoCosechasIncluidas(d.periodo)}`,
    ],
    generadoPor: d.generadoPor,
    generadoEn: d.generadoEn,
    pie: `AgroGestión · Producción — Terreno ${d.terreno.codigo} · ${d.terreno.nombre}`,
  });

  // 1. resumen
  pdf.titulo("1. Resumen del terreno");
  pdf.tarjetas([
    ["Peso cosechado", kg(t.pesoKg), `${num(t.cosechas)} cosechas en ${t.lotes} ${t.lotes === 1 ? "lote" : "lotes"}`],
    ["Frutos cosechados", num(t.frutos), `${num(t.descartados)} descartados (${pct(t.porcentajeDescarte)})`],
    ["Peso por fruto", kgFruto(t.pesoPromedioFrutoKg), "Promedio de todos los frutos del terreno"],
    ["Promedio por planta", kg(t.promedioPorPlantaKg), `${num(t.plantasConCosecha)} de ${num(t.plantas)} plantas con cosechas`],
  ]);
  pdf.parrafo(
    `Estado del cultivo: ${num(t.afectacionesActivas)} afectaciones activas; situaciones que requieren atención: ${t.alertas.CRITICO} críticas, ${t.alertas.ALTO} altas y ${t.alertas.MEDIO} medias.` +
      (t.sinEstado ? ` No se pudo consultar el estado de ${t.sinEstado} lote(s).` : ""),
  );

  // 2. comparación de lotes
  pdf.tituloConGrafico("2. Comparación de los lotes", NOTA_TERRENO, graficoDeLotes(d, OPC_PDF));
  pdf.tabla(
    ["Lote", "Plantas con cosechas", "Cosechas", "Frutos", "Peso", "Prom. por planta", "Peso/fruto", "Descarte", "Vs. terreno"],
    d.lotes.map((l) => {
      const r = l.rendimiento.resumen;
      return [
        nombreLote(l),
        `${num(r.plantasConCosecha)} de ${num(r.totalPlantas)}`,
        num(r.cosechas),
        num(r.frutos),
        kg(r.pesoKg),
        kg(r.promedioPorPlantaKg),
        kgFruto(r.pesoPromedioFrutoKg),
        pct(r.porcentajeDescarte),
        diferencia(l.vsTerreno),
      ];
    }),
    [1, 2, 3, 4, 5, 6, 7, 8],
    { 0: 34, 4: 21, 5: 19 },
  );

  // 3. por mes
  pdf.tituloConGrafico(
    "3. Producción por mes",
    "Peso cosechado en todo el terreno, según la fecha de realización de cada cosecha.",
    d.porMes.length ? graficoMeses(mesesCompletos(d), d.terreno.codigo, "", OPC_PDF) : null,
  );
  if (d.porMes.length) {
    const columnas = d.lotes.length <= 5;
    pdf.tabla(
      ["Mes", ...(columnas ? d.lotes.map((l) => l.rendimiento.lote.codigo) : ["Cosechas", "Frutos"]), "Peso total"],
      d.porMes.map((m) => [
        mesCorto(m.mes),
        ...(columnas
          ? d.lotes.map((l) => kg(l.rendimiento.porMes.find((x) => x.mes === m.mes)?.pesoKg ?? 0))
          : [num(m.cosechas), num(m.frutos)]),
        kg(m.pesoKg),
      ]),
      Array.from({ length: (columnas ? d.lotes.length : 2) + 1 }, (_, i) => i + 1),
    );
  } else {
    pdf.parrafo("Sin cosechas en el período.");
  }

  // 4. estado del cultivo por lote
  pdf.titulo("4. Estado del cultivo por lote", "Sanidad (módulo Fitosanitario) y situaciones que requieren atención en el período.");
  pdf.tabla(
    ["Lote", "Plantas", "Afectaciones activas", "Plantas afectadas", "Críticas", "Altas", "Medias"],
    d.lotes.map((l) => [
      nombreLote(l),
      plantasPorEstado(l),
      l.estado ? num(l.estado.sanidad.activas) : "—",
      l.estado ? num(l.estado.sanidad.plantasAfectadas) : "—",
      l.estado ? num(l.alertas.CRITICO) : "—",
      l.estado ? num(l.alertas.ALTO) : "—",
      l.estado ? num(l.alertas.MEDIO) : "—",
    ]),
    [2, 3, 4, 5, 6],
    { 0: 38 },
  );
  const importantes = alertasDelTerreno(d).filter((a) => a.nivel !== "MEDIO");
  if (importantes.length) {
    pdf.tabla(
      ["Lote", "Prioridad", "Situación", "Detalle"],
      importantes.map((a) => [a.lote, textoNivel(a.nivel), a.titulo, a.detalle]),
      [],
      { 0: 18, 1: 18, 2: 50 },
    );
  } else {
    pdf.parrafo("No hay situaciones críticas ni altas en los lotes del terreno.");
  }

  pdf.parrafo(NOTA_ANALISIS);
  return pdf.terminar();
}

// ------------------------------------------------------------------ Excel

export async function generarExcelTerreno(d: DatosReporteTerreno): Promise<Blob> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  wb.creator = d.generadoPor;
  wb.created = d.generadoEn;
  const t = d.total;
  const periodo = `${fechaCorta(d.periodo.desde)} a ${fechaCorta(d.periodo.hasta)}`;

  hojaResumen(
    wb,
    "Reporte general del terreno",
    [
      ["Terreno", `${d.terreno.codigo} · ${d.terreno.nombre}`],
      ["Lotes", t.lotes, FMT_ENTERO],
      ["Desde", fecha(d.periodo.desde), FMT_FECHA],
      ["Hasta", fecha(d.periodo.hasta), FMT_FECHA],
      ["Cosechas incluidas", d.periodo.soloValidados ? "Solo validadas" : "Registradas y validadas"],
      ["Generado por", d.generadoPor],
      ["Generado el", d.generadoEn, "dd/mm/yyyy hh:mm"],
      ["", ""],
      ["Peso cosechado", t.pesoKg, FMT_KG],
      ["Cosechas", t.cosechas, FMT_ENTERO],
      ["Frutos cosechados", t.frutos, FMT_ENTERO],
      ["Frutos descartados", t.descartados, FMT_ENTERO],
      ["Descarte", t.porcentajeDescarte, FMT_PCT],
      ["Peso promedio por fruto", t.pesoPromedioFrutoKg, FMT_KG3],
      ["Plantas del terreno", t.plantas, FMT_ENTERO],
      ["Plantas con cosechas", t.plantasConCosecha, FMT_ENTERO],
      ["Promedio por planta", t.promedioPorPlantaKg, FMT_KG],
      ["", ""],
      ["Afectaciones activas", t.afectacionesActivas, FMT_ENTERO],
      ["Situaciones críticas", t.alertas.CRITICO, FMT_ENTERO],
      ["Situaciones altas", t.alertas.ALTO, FMT_ENTERO],
      ["Situaciones medias", t.alertas.MEDIO, FMT_ENTERO],
      ...(t.sinEstado ? ([["Lotes sin estado consultado", t.sinEstado, FMT_ENTERO]] as [string, unknown, string][]) : []),
    ],
    `${NOTA_TERRENO} ${NOTA_ANALISIS}`,
  );

  hojaGraficos(wb, `Gráficos · ${d.terreno.codigo} · ${d.terreno.nombre}`, `Período: ${periodo}. Los datos están en las hojas Lotes y Por mes.`, [
    graficoDeLotes(d),
    d.porMes.length ? graficoMeses(mesesCompletos(d), `${d.terreno.codigo} · ${d.terreno.nombre}`, periodo) : null,
  ]);

  hojaTabla(
    wb.addWorksheet("Lotes"),
    [
      { titulo: "Lote", ancho: 10 },
      { titulo: "Nombre", ancho: 24 },
      { titulo: "Etapa", ancho: 16 },
      { titulo: "Plantas", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Plantas con cosechas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Cosechas", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Descartados", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 13, formato: FMT_KG },
      { titulo: "Promedio por planta", ancho: 14, formato: FMT_KG },
      { titulo: "Peso por fruto", ancho: 14, formato: FMT_KG3 },
      { titulo: "Descarte", ancho: 10, formato: FMT_PCT },
      { titulo: "Calidad buena", ancho: 12, formato: FMT_PCT },
      { titulo: "Vs. promedio del terreno", ancho: 16, formato: FMT_DIF },
      { titulo: "Cosechas sin planta", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Última cosecha", ancho: 14, formato: FMT_FECHA },
    ],
    d.lotes.map((l) => {
      const r = l.rendimiento;
      return [
        r.lote.codigo,
        r.lote.nombre,
        legible(r.lote.etapa),
        r.resumen.totalPlantas,
        r.resumen.plantasConCosecha,
        r.resumen.cosechas,
        r.resumen.frutos,
        r.resumen.descartados,
        r.resumen.pesoKg,
        r.resumen.promedioPorPlantaKg,
        r.resumen.pesoPromedioFrutoKg,
        r.resumen.porcentajeDescarte,
        r.resumen.porcentajeCalidadBuena,
        l.vsTerreno,
        r.sinPlanta?.cosechas ?? 0,
        fecha(r.resumen.ultimaCosecha),
      ];
    }),
  );

  // Producción por mes: una columna por lote y el total, para comparar la evolución.
  const columnasMes: Columna[] = [
    { titulo: "Mes", ancho: 12 },
    ...d.lotes.map((l) => ({ titulo: `${l.rendimiento.lote.codigo} (kg)`, ancho: 13, formato: FMT_KG })),
    { titulo: "Total cosechas", ancho: 12, formato: FMT_ENTERO },
    { titulo: "Total frutos", ancho: 12, formato: FMT_ENTERO },
    { titulo: "Total peso", ancho: 13, formato: FMT_KG },
  ];
  hojaTabla(
    wb.addWorksheet("Por mes"),
    columnasMes,
    d.porMes.map((m) => [
      mesCorto(m.mes),
      ...d.lotes.map((l) => l.rendimiento.porMes.find((x) => x.mes === m.mes)?.pesoKg ?? 0),
      m.cosechas,
      m.frutos,
      m.pesoKg,
    ]),
  );

  hojaTabla(
    wb.addWorksheet("Estado por lote"),
    [
      { titulo: "Lote", ancho: 22 },
      { titulo: "Plantas por estado", ancho: 40 },
      { titulo: "Afectaciones activas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Controladas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Plantas afectadas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Situaciones críticas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Situaciones altas", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Situaciones medias", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Estación de monitoreo", ancho: 24 },
    ],
    d.lotes.map((l) => [
      nombreLote(l),
      plantasPorEstado(l),
      l.estado?.sanidad.activas ?? null,
      l.estado?.sanidad.controladas ?? null,
      l.estado?.sanidad.plantasAfectadas ?? null,
      l.estado ? l.alertas.CRITICO : null,
      l.estado ? l.alertas.ALTO : null,
      l.estado ? l.alertas.MEDIO : null,
      l.estado ? (l.estado.clima?.estaciones.map((e) => e.nombre).join(", ") ?? "Sin estación") : "No consultado",
    ]),
  );

  hojaTabla(
    wb.addWorksheet("Atención"),
    [
      { titulo: "Lote", ancho: 10 },
      { titulo: "Prioridad", ancho: 11 },
      { titulo: "Situación", ancho: 44 },
      { titulo: "Detalle", ancho: 80 },
    ],
    alertasDelTerreno(d).map((a) => [a.lote, textoNivel(a.nivel), a.titulo, a.detalle]),
  );

  hojaTabla(
    wb.addWorksheet("Plantas"),
    [
      { titulo: "Lote", ancho: 10 },
      { titulo: "Planta", ancho: 20 },
      { titulo: "Fila", ancho: 7, formato: FMT_ENTERO },
      { titulo: "Columna", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Estado", ancho: 15 },
      { titulo: "Cosechas", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 13, formato: FMT_KG },
      { titulo: "Peso por fruto", ancho: 14, formato: FMT_KG3 },
      { titulo: "Descarte", ancho: 10, formato: FMT_PCT },
      { titulo: "Vs. promedio de su lote", ancho: 18, formato: FMT_DIF },
    ],
    d.lotes.flatMap((l) =>
      l.rendimiento.plantas.map((p) => [
        l.rendimiento.lote.codigo,
        p.codigo,
        p.fila,
        p.columna,
        textoEstadoPlanta(p.estado),
        p.cosechas,
        p.frutos,
        p.pesoKg,
        p.pesoPromedioFrutoKg,
        p.porcentajeDescarte,
        p.vsPromedio,
      ]),
    ),
  );

  return aBlob(wb);
}

import { fechaCorta, mesCorto, mesesEntre } from "@/lib/fechas";
import { diferencia, kg, kgFruto, num, pct } from "@/lib/formato";
import { frente, puestoEnLote, textoCosechasIncluidas, textoEstadoPlanta, type DatosReportePlanta } from "./datos";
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
} from "./excel-base";
import { graficoMeses, graficoPlantas } from "./graficos";
import { DocumentoPdf, OPC_PDF } from "./pdf-base";

/**
 * HU05 – Reporte de rendimiento de una planta: sus cosechas, la comparación con
 * el promedio del lote (y su puesto entre las plantas del lote) y la producción por mes.
 */

const NOTA_PLANTA =
  "El promedio del lote considera solo las plantas que tuvieron cosechas en el período. Las cosechas registradas para todo el lote, sin planta, no se cuentan en la planta.";

/** Diferencia en puntos porcentuales (para el descarte, que ya es un %). */
const puntos = (a: number | null, b: number | null) =>
  a === null || b === null ? null : Math.round((a - b) * 10) / 10;
const textoPuntos = (v: number | null) =>
  v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("es-EC")} pts`;

/** Todos los meses del período (los vacíos con 0), para que el gráfico no se salte meses. */
function mesesCompletos(d: DatosReportePlanta) {
  const r = d.planta;
  const porMes = new Map(r.porMes.map((m) => [m.mes, m.pesoKg]));
  return mesesEntre(r.periodo.desde, r.periodo.hasta).map((mes) => ({ mes, pesoKg: porMes.get(mes) ?? 0 }));
}

function comparacion(d: DatosReportePlanta) {
  const { resumen, promedioLote: prom } = d.planta;
  return [
    {
      indicador: "Peso cosechado",
      planta: resumen.pesoKg,
      lote: prom.pesoKgPorPlanta,
      dif: frente(resumen.pesoKg, prom.pesoKgPorPlanta),
      enPuntos: false,
    },
    {
      indicador: "Peso promedio por fruto",
      planta: resumen.pesoPromedioFrutoKg,
      lote: prom.pesoPromedioFrutoKg,
      dif: frente(resumen.pesoPromedioFrutoKg, prom.pesoPromedioFrutoKg),
      enPuntos: false,
    },
    {
      indicador: "Descarte",
      planta: resumen.porcentajeDescarte,
      lote: prom.porcentajeDescarte,
      dif: puntos(resumen.porcentajeDescarte, prom.porcentajeDescarte),
      enPuntos: true,
    },
  ];
}

// ------------------------------------------------------------------ PDF

export async function generarPdfPlanta(d: DatosReportePlanta): Promise<Blob> {
  const r = d.planta;
  const p = r.planta;
  const pdf = await DocumentoPdf.crear({
    titulo: "Reporte de producción de la planta",
    lineas: [
      `Planta ${p.codigo}  —  ${p.lote.codigo} · ${p.lote.nombre}  —  ${p.terreno}`,
      `Período: ${fechaCorta(r.periodo.desde)} – ${fechaCorta(r.periodo.hasta)} · ${textoCosechasIncluidas(r.periodo)}`,
    ],
    generadoPor: d.generadoPor,
    generadoEn: d.generadoEn,
    pie: `AgroGestión · Producción — Planta ${p.codigo} · ${p.lote.codigo}`,
  });

  const ficha = [
    p.fila !== null ? `Fila ${p.fila}, columna ${p.columna}` : null,
    `estado: ${textoEstadoPlanta(p.estado).toLowerCase()}`,
    p.fechaSiembra ? `sembrada el ${fechaCorta(p.fechaSiembra)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  pdf.parrafo(`${ficha}.`);

  // 1. resumen
  const prom = r.promedioLote;
  const vsPeso = frente(r.resumen.pesoKg, prom.pesoKgPorPlanta);
  const vsFruto = frente(r.resumen.pesoPromedioFrutoKg, prom.pesoPromedioFrutoKg);
  pdf.titulo("1. Resumen de la planta");
  pdf.tarjetas([
    ["Peso cosechado", kg(r.resumen.pesoKg), `${diferencia(vsPeso)} frente al promedio del lote (${kg(prom.pesoKgPorPlanta)})`],
    ["Frutos cosechados", num(r.resumen.frutos), `${num(r.resumen.cosechas)} cosechas · última ${fechaCorta(r.resumen.ultimaCosecha)}`],
    ["Peso por fruto", kgFruto(r.resumen.pesoPromedioFrutoKg), `${diferencia(vsFruto)} frente al lote (${kgFruto(prom.pesoPromedioFrutoKg)})`],
    ["Descarte", pct(r.resumen.porcentajeDescarte), `${num(r.resumen.descartados)} frutos descartados · lote ${pct(prom.porcentajeDescarte)}`],
  ]);

  if (r.resumen.cosechas === 0) {
    pdf.parrafo("La planta no tiene cosechas registradas en el período elegido.");
    return pdf.terminar();
  }

  // 2. comparación con el lote
  const { puesto, de } = puestoEnLote(d);
  pdf.titulo(
    "2. Comparación con el promedio del lote",
    `${puesto ? `Por peso cosechado, la planta ocupa el puesto ${puesto} de ${de} plantas con cosechas del lote ${p.lote.codigo}. ` : ""}${NOTA_PLANTA}`,
  );
  pdf.tabla(
    ["Indicador", "Planta", "Promedio del lote", "Diferencia"],
    comparacion(d).map((c) => [
      c.indicador,
      c.indicador === "Descarte" ? pct(c.planta) : c.indicador === "Peso cosechado" ? kg(c.planta) : kgFruto(c.planta),
      c.indicador === "Descarte" ? pct(c.lote) : c.indicador === "Peso cosechado" ? kg(c.lote) : kgFruto(c.lote),
      c.enPuntos ? textoPuntos(c.dif) : diferencia(c.dif),
    ]),
    [1, 2, 3],
  );
  pdf.imagen(
    graficoPlantas(d.lote.plantas, d.lote.resumen.promedioPorPlantaKg, d.lote.lote.codigo, { ...OPC_PDF, resaltar: p.id }),
    `Peso cosechado por planta en el lote ${p.lote.codigo}`,
  );

  // 3. por mes
  pdf.tituloConGrafico(
    "3. Producción por mes",
    "Peso cosechado de la planta, según la fecha de realización de cada cosecha.",
    graficoMeses(mesesCompletos(d), p.codigo, "", OPC_PDF),
  );
  pdf.tabla(
    ["Mes", "Cosechas", "Frutos", "Descartados", "Peso"],
    r.porMes.map((m) => [mesCorto(m.mes), num(m.cosechas), num(m.frutos), num(m.descartados), kg(m.pesoKg)]),
    [1, 2, 3, 4],
  );

  // 4. cosechas
  pdf.titulo("4. Cosechas registradas", "De la más reciente a la más antigua.");
  pdf.tabla(
    ["Fecha", "Tarea", "Frutos", "Peso", "Descartados", "Madurez", "Calidad", "Estado", "Registró"],
    r.cosechas.map((c) => [
      fechaCorta(c.fecha),
      `#${c.tareaId}`,
      num(c.frutos),
      kg(c.pesoKg),
      num(c.descartados),
      c.madurez ?? "—",
      c.calidad ?? "—",
      c.estado === "VALIDADO" ? "Validado" : "Por validar",
      c.estudiante ?? "—",
    ]),
    [2, 3, 4],
  );
  const conObservacion = r.cosechas.filter((c) => c.observaciones);
  if (conObservacion.length) {
    pdf.tabla(
      ["Fecha", "Observaciones de las cosechas"],
      conObservacion.map((c) => [fechaCorta(c.fecha), c.observaciones ?? ""]),
      [],
      { 0: 24 },
    );
  }

  return pdf.terminar();
}

// ------------------------------------------------------------------ Excel

export async function generarExcelPlanta(d: DatosReportePlanta): Promise<Blob> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  wb.creator = d.generadoPor;
  wb.created = d.generadoEn;
  const r = d.planta;
  const p = r.planta;
  const prom = r.promedioLote;
  const { puesto, de } = puestoEnLote(d);
  const comp = comparacion(d);

  hojaResumen(
    wb,
    "Reporte de producción de la planta",
    [
      ["Planta", p.codigo],
      ["Ubicación", p.fila !== null ? `Fila ${p.fila}, columna ${p.columna}` : "—"],
      ["Estado", textoEstadoPlanta(p.estado)],
      ["Fecha de siembra", fecha(p.fechaSiembra), FMT_FECHA],
      ["Lote", `${p.lote.codigo} · ${p.lote.nombre}`],
      ["Terreno", p.terreno],
      ["Desde", fecha(r.periodo.desde), FMT_FECHA],
      ["Hasta", fecha(r.periodo.hasta), FMT_FECHA],
      ["Cosechas incluidas", r.periodo.soloValidados ? "Solo validadas" : "Registradas y validadas"],
      ["Generado por", d.generadoPor],
      ["Generado el", d.generadoEn, "dd/mm/yyyy hh:mm"],
      ["", ""],
      ["Peso cosechado", r.resumen.pesoKg, FMT_KG],
      ["Cosechas", r.resumen.cosechas, FMT_ENTERO],
      ["Frutos cosechados", r.resumen.frutos, FMT_ENTERO],
      ["Frutos descartados", r.resumen.descartados, FMT_ENTERO],
      ["Descarte", r.resumen.porcentajeDescarte, FMT_PCT],
      ["Peso promedio por fruto", r.resumen.pesoPromedioFrutoKg, FMT_KG3],
      ["Cosechas con calidad buena", r.resumen.porcentajeCalidadBuena, FMT_PCT],
      ["Última cosecha", fecha(r.resumen.ultimaCosecha), FMT_FECHA],
      ["", ""],
      ["Promedio del lote: peso por planta", prom.pesoKgPorPlanta, FMT_KG],
      ["Promedio del lote: peso por fruto", prom.pesoPromedioFrutoKg, FMT_KG3],
      ["Promedio del lote: descarte", prom.porcentajeDescarte, FMT_PCT],
      ["Plantas del lote con cosechas", prom.plantasConCosecha, FMT_ENTERO],
      ["Peso frente al promedio del lote", comp[0].dif, FMT_DIF],
      ["Peso por fruto frente al lote", comp[1].dif, FMT_DIF],
      ["Descarte frente al lote (puntos)", comp[2].dif, '+0.0" pts";-0.0" pts";0" pts"'],
      ["Puesto en el lote por peso cosechado", puesto ? `${puesto} de ${de}` : "Sin cosechas"],
    ],
    NOTA_PLANTA,
  );

  hojaGraficos(
    wb,
    `Gráficos · Planta ${p.codigo}`,
    `Período: ${fechaCorta(r.periodo.desde)} a ${fechaCorta(r.periodo.hasta)}. Los datos están en las hojas Por mes y Plantas del lote.`,
    [
      graficoPlantas(d.lote.plantas, d.lote.resumen.promedioPorPlantaKg, `${p.lote.codigo} · ${p.lote.nombre}`, { resaltar: p.id }),
      r.porMes.length ? graficoMeses(mesesCompletos(d), `Planta ${p.codigo}`, `${fechaCorta(r.periodo.desde)} a ${fechaCorta(r.periodo.hasta)}`) : null,
    ],
  );

  hojaTabla(
    wb.addWorksheet("Cosechas"),
    [
      { titulo: "Fecha", ancho: 12, formato: FMT_FECHA },
      { titulo: "Tarea", ancho: 8, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 12, formato: FMT_KG },
      { titulo: "Descartados", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Madurez", ancho: 12 },
      { titulo: "Calidad", ancho: 10 },
      { titulo: "Estado", ancho: 12 },
      { titulo: "Registró", ancho: 26 },
      { titulo: "Observaciones", ancho: 44 },
    ],
    r.cosechas.map((c) => [
      fecha(c.fecha),
      c.tareaId,
      c.frutos,
      c.pesoKg,
      c.descartados,
      c.madurez,
      c.calidad,
      c.estado === "VALIDADO" ? "Validado" : "Por validar",
      c.estudiante,
      c.observaciones,
    ]),
  );

  hojaTabla(
    wb.addWorksheet("Por mes"),
    [
      { titulo: "Mes", ancho: 12 },
      { titulo: "Cosechas", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Descartados", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 13, formato: FMT_KG },
    ],
    r.porMes.map((m) => [mesCorto(m.mes), m.cosechas, m.frutos, m.descartados, m.pesoKg]),
  );

  // Todas las plantas del lote, de mayor a menor peso, con la planta del reporte en negrita.
  const plantas = [...d.lote.plantas].sort((a, b) => b.pesoKg - a.pesoKg);
  const hoja = wb.addWorksheet("Plantas del lote");
  hojaTabla(
    hoja,
    [
      { titulo: "Puesto", ancho: 8, formato: FMT_ENTERO },
      { titulo: "Planta", ancho: 20 },
      { titulo: "Fila", ancho: 7, formato: FMT_ENTERO },
      { titulo: "Columna", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Cosechas", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 13, formato: FMT_KG },
      { titulo: "Peso por fruto", ancho: 14, formato: FMT_KG3 },
      { titulo: "Descarte", ancho: 10, formato: FMT_PCT },
      { titulo: "Vs. promedio del lote", ancho: 18, formato: FMT_DIF },
    ],
    plantas.map((x, i) => [
      x.cosechas > 0 ? i + 1 : null,
      x.codigo,
      x.fila,
      x.columna,
      x.cosechas,
      x.frutos,
      x.pesoKg,
      x.pesoPromedioFrutoKg,
      x.porcentajeDescarte,
      x.vsPromedio,
    ]),
  );
  const fila = plantas.findIndex((x) => x.id === p.id);
  if (fila >= 0) {
    hoja.getRow(fila + 2).eachCell((c) => {
      c.font = { bold: true };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDF" } };
    });
  }

  return aBlob(wb);
}

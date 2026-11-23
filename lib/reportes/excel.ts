import type { Worksheet } from "exceljs";
import { fechaCorta, mesCorto, mesesEntre } from "@/lib/fechas";
import {
  NOTA_ANALISIS,
  textoEstadoAfectacion,
  textoEstadoPlanta,
  textoNivel,
  textoResultado,
  textoSeveridad,
  type DatosReporte,
} from "./datos";
import { graficoMeses, graficoPlantas, graficoSensor, type ImagenGrafico } from "./graficos";

const VERDE = "FF1B4332";
const NEUTRO = "FFF8F9FA";
const FMT_KG = '#,##0.00 "kg"';
const FMT_KG3 = '#,##0.000 "kg"';
const FMT_PCT = '0.0 "%"';
const FMT_ENTERO = "#,##0";
const FMT_FECHA = "dd/mm/yyyy";

/** «2026-10-20» → fecha de Excel (sin desfase de zona horaria). */
const fecha = (f: string | null) => {
  if (!f) return null;
  const [a, m, d] = f.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};

interface Columna {
  titulo: string;
  ancho: number;
  formato?: string;
}

/** Hoja con encabezado verde, filtros, filas alternas y columnas con formato. */
function hojaTabla(ws: Worksheet, columnas: Columna[], filas: unknown[][], filaInicio = 1) {
  ws.columns = columnas.map((c) => ({ width: c.ancho }));
  const cab = ws.getRow(filaInicio);
  columnas.forEach((c, i) => {
    const celda = cab.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: "FFFFFFFF" } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
    celda.alignment = { vertical: "middle", wrapText: true };
  });
  cab.height = 20;
  filas.forEach((f, n) => {
    const fila = ws.getRow(filaInicio + 1 + n);
    f.forEach((v, i) => {
      const celda = fila.getCell(i + 1);
      celda.value = v as never;
      if (columnas[i].formato) celda.numFmt = columnas[i].formato!;
      if (n % 2 === 1) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NEUTRO } };
      celda.alignment = { vertical: "top", wrapText: typeof v === "string" && v.length > 40 };
    });
  });
  if (filas.length) {
    ws.autoFilter = { from: { row: filaInicio, column: 1 }, to: { row: filaInicio + filas.length, column: columnas.length } };
  }
  ws.views = [{ state: "frozen", ySplit: filaInicio }];
}

/** Excel del lote: una hoja por tema para que el docente ordene, filtre y calcule. */
export async function generarExcel(d: DatosReporte): Promise<Blob> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  wb.creator = d.generadoPor;
  wb.created = d.generadoEn;
  const r = d.rendimiento;
  const e = d.estado;

  // ---------------------------------------------------------- Resumen
  const res = wb.addWorksheet("Resumen");
  res.columns = [{ width: 34 }, { width: 46 }];
  const titulo = res.getCell("A1");
  titulo.value = "Reporte de producción del lote";
  titulo.font = { bold: true, size: 16, color: { argb: VERDE } };
  res.getCell("A2").value = "AgroGestión · Producción";
  res.getCell("A2").font = { color: { argb: "FF687076" } };
  const datos: [string, unknown, string?][] = [
    ["Lote", `${r.lote.codigo} · ${r.lote.nombre}`],
    ["Terreno", `${r.lote.terreno.codigo} · ${r.lote.terreno.nombre}`],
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
    ["Plantas del lote", r.resumen.totalPlantas, FMT_ENTERO],
    ["Plantas con cosechas", r.resumen.plantasConCosecha, FMT_ENTERO],
    ["Promedio por planta", r.resumen.promedioPorPlantaKg, FMT_KG],
    ["Cosechas de todo el lote (sin planta)", r.sinPlanta?.cosechas ?? 0, FMT_ENTERO],
    ["", ""],
    ["Afectaciones activas", e.sanidad.activas, FMT_ENTERO],
    ["Plantas afectadas en el período", e.sanidad.plantasAfectadas, FMT_ENTERO],
    ["Peso promedio: plantas con afectaciones", e.sanidad.comparacion.afectadas.pesoKgPromedio, FMT_KG],
    ["Peso promedio: plantas sanas", e.sanidad.comparacion.sanas.pesoKgPromedio, FMT_KG],
  ];
  datos.forEach(([k, v, f], i) => {
    const fila = res.getRow(4 + i);
    fila.getCell(1).value = k;
    fila.getCell(1).font = { bold: true };
    fila.getCell(2).value = v as never;
    if (f) fila.getCell(2).numFmt = f;
    fila.getCell(2).alignment = { horizontal: "left" };
  });
  const nota = res.getCell(`A${4 + datos.length + 1}`);
  nota.value = NOTA_ANALISIS;
  nota.font = { italic: true, color: { argb: "FF687076" } };
  res.mergeCells(`A${4 + datos.length + 1}:B${4 + datos.length + 3}`);
  nota.alignment = { wrapText: true, vertical: "top" };

  // ---------------------------------------------------------- Gráficos (imágenes; los datos están en las otras hojas)
  const lote = `${r.lote.codigo} · ${r.lote.nombre}`;
  const periodo = `${fechaCorta(r.periodo.desde)} a ${fechaCorta(r.periodo.hasta)}`;
  const porMes = new Map(r.porMes.map((m) => [m.mes, m.pesoKg]));
  const meses = mesesEntre(r.periodo.desde, r.periodo.hasta).map((mes) => ({ mes, pesoKg: porMes.get(mes) ?? 0 }));
  const estacion = e.clima?.estaciones.map((x) => x.nombre).join(", ") ?? "";
  const graficos = [
    graficoPlantas(r.plantas, r.resumen.promedioPorPlantaKg, lote),
    r.porMes.length ? graficoMeses(meses, lote, periodo) : null,
    ...(e.clima?.sensores ?? [])
      .filter((s) => s.tipo === "TEMPERATURA" || s.tipo === "HUMEDAD")
      .map((s) => graficoSensor(s, estacion)),
  ].filter((g): g is ImagenGrafico => g !== null);

  const gr = wb.addWorksheet("Gráficos", {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  gr.getColumn(1).width = 2;
  for (let c = 2; c <= 16; c++) gr.getColumn(c).width = 11;
  gr.mergeCells("B1:P1");
  const cabecera = gr.getCell("B1");
  cabecera.value = `Gráficos · ${lote}`;
  cabecera.font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
  cabecera.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
  cabecera.alignment = { vertical: "middle", indent: 1 };
  gr.getRow(1).height = 30;
  gr.mergeCells("B2:P2");
  gr.getCell("B2").value = `Período: ${periodo}. Los datos de cada gráfico están en las hojas Plantas, Por mes y Clima diario.`;
  gr.getCell("B2").font = { italic: true, color: { argb: "FF687076" } };
  if (!graficos.length) {
    gr.getCell("B4").value = "No hay datos suficientes para dibujar gráficos en el período.";
  }
  let filaGrafico = 3; // las imágenes se ubican por fila (base 0) y miden ~20 px por fila
  const ANCHO_IMG = 820;
  for (const g of graficos) {
    const altoImg = Math.round((g.alto / g.ancho) * ANCHO_IMG);
    const id = wb.addImage({ base64: g.dataUrl, extension: "png" });
    gr.addImage(id, { tl: { col: 1, row: filaGrafico }, ext: { width: ANCHO_IMG, height: altoImg } });
    filaGrafico += Math.ceil(altoImg / 20) + 2;
  }

  // ---------------------------------------------------------- Plantas
  hojaTabla(
    wb.addWorksheet("Plantas"),
    [
      { titulo: "Planta", ancho: 20 },
      { titulo: "Fila", ancho: 7, formato: FMT_ENTERO },
      { titulo: "Columna", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Estado", ancho: 15 },
      { titulo: "Cosechas", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 10, formato: FMT_ENTERO },
      { titulo: "Descartados", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 13, formato: FMT_KG },
      { titulo: "Peso por fruto", ancho: 14, formato: FMT_KG3 },
      { titulo: "Descarte", ancho: 10, formato: FMT_PCT },
      { titulo: "Calidad buena", ancho: 13, formato: FMT_PCT },
      { titulo: "Vs. promedio del lote", ancho: 18, formato: '+0.0 "%";-0.0 "%";0 "%"' },
      { titulo: "Última cosecha", ancho: 14, formato: FMT_FECHA },
    ],
    r.plantas.map((p) => [
      p.codigo,
      p.fila,
      p.columna,
      textoEstadoPlanta(p.estado),
      p.cosechas,
      p.frutos,
      p.descartados,
      p.pesoKg,
      p.pesoPromedioFrutoKg,
      p.porcentajeDescarte,
      p.porcentajeCalidadBuena,
      p.vsPromedio,
      fecha(p.ultimaCosecha),
    ]),
  );

  // ---------------------------------------------------------- Cosechas
  hojaTabla(
    wb.addWorksheet("Cosechas"),
    [
      { titulo: "Fecha", ancho: 12, formato: FMT_FECHA },
      { titulo: "Planta", ancho: 20 },
      { titulo: "Tarea", ancho: 8, formato: FMT_ENTERO },
      { titulo: "Frutos", ancho: 9, formato: FMT_ENTERO },
      { titulo: "Peso", ancho: 12, formato: FMT_KG },
      { titulo: "Descartados", ancho: 12, formato: FMT_ENTERO },
      { titulo: "Madurez", ancho: 12 },
      { titulo: "Calidad", ancho: 10 },
      { titulo: "Estado", ancho: 12 },
      { titulo: "Registró", ancho: 26 },
      { titulo: "Observaciones", ancho: 40 },
    ],
    d.plantas
      .flatMap((p) =>
        p.cosechas.map((c) => [
          fecha(c.fecha),
          p.planta.codigo,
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
      )
      .sort((a, b) => (b[0] as Date).getTime() - (a[0] as Date).getTime()),
  );

  // ---------------------------------------------------------- Producción por mes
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

  // ---------------------------------------------------------- Situaciones
  hojaTabla(
    wb.addWorksheet("Atención"),
    [
      { titulo: "Prioridad", ancho: 11 },
      { titulo: "Situación", ancho: 44 },
      { titulo: "Detalle", ancho: 80 },
    ],
    e.alertas.map((a) => [textoNivel(a.nivel), a.titulo, a.detalle]),
  );

  // ---------------------------------------------------------- Sanidad
  hojaTabla(
    wb.addWorksheet("Sanidad"),
    [
      { titulo: "Afectación", ancho: 22 },
      { titulo: "Tipo", ancho: 12 },
      { titulo: "Planta", ancho: 20 },
      { titulo: "Detectada", ancho: 12, formato: FMT_FECHA },
      { titulo: "Severidad inicial", ancho: 15 },
      { titulo: "Estado", ancho: 18 },
      { titulo: "Cerrada", ancho: 12, formato: FMT_FECHA },
      { titulo: "Tratamientos", ancho: 44 },
      { titulo: "Seguimientos", ancho: 44 },
    ],
    e.sanidad.afectaciones.map((a) => [
      a.nombre,
      a.tipo === "PLAGA" ? "Plaga" : "Enfermedad",
      a.planta.codigo,
      fecha(a.fechaDeteccion),
      textoSeveridad(a.severidadInicial),
      textoEstadoAfectacion(a.estado, a.severidadActual ?? a.severidadInicial),
      fecha(a.fechaCierre),
      a.tratamientos
        .map((t) => `${fechaCorta(t.fecha)}: ${t.insumo ?? t.producto ?? "—"}${t.dosis !== null ? ` (${t.dosis.toLocaleString("es-EC")} ${t.unidad ?? ""})` : ""}`)
        .join("\n") ||
        "Sin tratamiento",
      a.seguimientos.map((s) => `${fechaCorta(s.fecha)}: ${textoResultado(s.resultado)}${s.observacion ? ` — ${s.observacion}` : ""}`).join("\n") || "—",
    ]),
  );

  // ---------------------------------------------------------- Clima
  const clima = wb.addWorksheet("Clima diario");
  if (e.clima) {
    const sensores = e.clima.sensores.filter((s) => s.porDia.length);
    const dias = [...new Set(sensores.flatMap((s) => s.porDia.map((p) => p.dia)))].sort();
    const columnas: Columna[] = [{ titulo: "Día", ancho: 12, formato: FMT_FECHA }];
    sensores.forEach((s) => {
      const f = `0.0 "${s.unidad ?? ""}"`;
      columnas.push(
        { titulo: `${s.nombre} promedio`, ancho: 16, formato: f },
        { titulo: `${s.nombre} mínima`, ancho: 15, formato: f },
        { titulo: `${s.nombre} máxima`, ancho: 15, formato: f },
      );
    });
    const indice = sensores.map((s) => new Map(s.porDia.map((p) => [p.dia, p])));
    hojaTabla(
      clima,
      columnas,
      dias.map((dia) => [
        fecha(dia),
        ...indice.flatMap((m) => {
          const p = m.get(dia);
          return [p?.promedio ?? null, p?.minimo ?? null, p?.maximo ?? null];
        }),
      ]),
    );
  } else {
    clima.getCell("A1").value = "El lote no tiene una estación de monitoreo instalada.";
  }

  // ---------------------------------------------------------- Insumos
  hojaTabla(
    wb.addWorksheet("Insumos"),
    [
      { titulo: "Insumo", ancho: 30 },
      { titulo: "Tipo", ancho: 24 },
      { titulo: "Cantidad / dosis", ancho: 15, formato: "#,##0.00" },
      { titulo: "Unidad", ancho: 9 },
      { titulo: "Uso", ancho: 40 },
      { titulo: "Desde", ancho: 12, formato: FMT_FECHA },
      { titulo: "Hasta", ancho: 12, formato: FMT_FECHA },
    ],
    [
      ...e.insumos.map((i) => [
        i.nombre,
        i.categoria.charAt(0) + i.categoria.slice(1).toLowerCase(),
        i.cantidad,
        i.unidad,
        `${i.actividades ?? "—"} · ${i.tareas} ${i.tareas === 1 ? "tarea" : "tareas"}`,
        fecha(i.primera),
        fecha(i.ultima),
      ]),
      ...e.sanidad.afectaciones.flatMap((a) =>
        a.tratamientos.map((t) => [
          t.insumo ?? t.producto ?? "—",
          "Tratamiento fitosanitario",
          t.dosis,
          t.unidad,
          `${a.nombre} · planta ${a.planta.codigo}`,
          fecha(t.fecha),
          fecha(t.fecha),
        ]),
      ),
    ],
  );

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
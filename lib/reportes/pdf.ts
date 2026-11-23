import type { jsPDF as JsPDF } from "jspdf";
import { fechaCorta, mesCorto, mesesEntre } from "@/lib/fechas";
import { diferencia, kg, kgFruto, num, pct } from "@/lib/formato";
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

// Paleta del sistema (RGB).
const VERDE: [number, number, number] = [27, 67, 50]; // #1B4332
const HOJA: [number, number, number] = [59, 138, 51]; // #3B8A33 (datos)
const NEUTRO: [number, number, number] = [248, 249, 250]; // #F8F9FA
const TEXTO: [number, number, number] = [27, 29, 30];
const GRIS: [number, number, number] = [104, 112, 118];
const BORDE: [number, number, number] = [222, 226, 230];

const MARGEN = 14;
/** En el PDF los gráficos van sin título (ya lo pone la sección) y más angostos, para que las letras se lean. */
const PDF = { ancho: 760, conTitulo: false };
/** La fuente estándar del PDF no tiene algunos signos (− y espacios finos): se cambian por equivalentes. */
const limpio = (s: string) => s.replace(/[\u202f\u00a0]/g, " ").replace(/\u2212/g, "-");
const es = (v: number | null, d = 1) =>
  v === null ? "—" : new Intl.NumberFormat("es-EC", { maximumFractionDigits: d }).format(v);

/** PDF del lote: rendimiento (HU02) + estado del cultivo (HU04). Devuelve el archivo. */
export async function generarPdf(d: DatosReporte): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const r = d.rendimiento;
  const e = d.estado;
  let y = 0;

  // ---------------------------------------------------------- utilidades
  const finTabla = () => (doc as JsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const espacio = (necesario: number) => {
    if (y + necesario > alto - 18) {
      doc.addPage();
      y = 18;
    }
  };
  const titulo = (texto: string, sub?: string) => {
    espacio(36); // el título nunca queda solo al final de la página
    y += 4;
    doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...VERDE);
    doc.text(texto, MARGEN, y);
    doc.setDrawColor(...HOJA).setLineWidth(0.6).line(MARGEN, y + 1.8, MARGEN + 18, y + 1.8);
    y += 6;
    if (sub) {
      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...GRIS);
      const lineas = doc.splitTextToSize(sub, ancho - MARGEN * 2);
      doc.text(lineas, MARGEN, y);
      y += lineas.length * 3.6 + 1;
    }
  };
  const tabla = (cabecera: string[], filas: (string | number)[][], derecha: number[] = [], anchos?: Record<number, number>) => {
    autoTable(doc, {
      startY: y,
      head: [cabecera],
      body: filas.map((f) => f.map((c) => limpio(String(c)))),
      margin: { left: MARGEN, right: MARGEN, top: 18, bottom: 18 },
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 1.8, textColor: TEXTO, lineColor: BORDE, lineWidth: 0.2 },
      headStyles: { fillColor: VERDE, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: NEUTRO },
      columnStyles: Object.fromEntries([
        ...derecha.map((i) => [i, { halign: "right" as const }]),
        ...Object.entries(anchos ?? {}).map(([i, w]) => [Number(i), { cellWidth: w, ...(derecha.includes(Number(i)) ? { halign: "right" as const } : {}) }]),
      ]),
    });
    y = finTabla() + 4;
  };
  /** Inserta un gráfico a todo el ancho; si no cabe, pasa a la página siguiente. */
  const altoImagen = (g: ImagenGrafico) => (g.alto / g.ancho) * (ancho - MARGEN * 2);
  const imagen = (g: ImagenGrafico | null, rotulo?: string) => {
    if (!g) return;
    const w = ancho - MARGEN * 2;
    const h = altoImagen(g);
    espacio(h + 3 + (rotulo ? 5 : 0)); // el rótulo nunca queda separado de su gráfico
    if (rotulo) {
      doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(...TEXTO);
      doc.text(rotulo, MARGEN, y + 2);
      y += 5;
    }
    doc.addImage(g.dataUrl, "PNG", MARGEN, y, w, h, undefined, "FAST");
    y += h + 3;
  };
  const parrafo = (texto: string, color = GRIS) => {
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...color);
    const lineas = doc.splitTextToSize(texto, ancho - MARGEN * 2);
    espacio(lineas.length * 3.8 + 2);
    doc.text(lineas, MARGEN, y);
    y += lineas.length * 3.8 + 2;
  };

  // ---------------------------------------------------------- encabezado
  doc.setFillColor(...VERDE).rect(0, 0, ancho, 34, "F");
  doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(116, 195, 101);
  doc.text("AGROGESTIÓN · PRODUCCIÓN", MARGEN, 10);
  doc.setFontSize(16).setTextColor(255);
  doc.text("Reporte de producción del lote", MARGEN, 18);
  doc.setFont("helvetica", "normal").setFontSize(9.5);
  doc.text(`${r.lote.codigo} · ${r.lote.nombre}  —  ${r.lote.terreno.codigo} · ${r.lote.terreno.nombre}`, MARGEN, 24.5);
  doc.text(
    `Período: ${fechaCorta(r.periodo.desde)} – ${fechaCorta(r.periodo.hasta)} · ${r.periodo.soloValidados ? "solo cosechas validadas" : "cosechas registradas y validadas"}`,
    MARGEN,
    29.5,
  );
  doc.setFontSize(8).setTextColor(210, 230, 215);
  const generado = limpio(`Generado el ${d.generadoEn.toLocaleString("es-EC", { dateStyle: "long", timeStyle: "short" })}`);
  doc.text(generado, ancho - MARGEN, 10, { align: "right" });
  doc.text(`por ${d.generadoPor}`, ancho - MARGEN, 14, { align: "right" });
  y = 42;

  // ---------------------------------------------------------- 1. resumen
  titulo("1. Resumen del rendimiento");
  const tarjetas: [string, string, string][] = [
    ["Peso cosechado", kg(r.resumen.pesoKg), `${num(r.resumen.cosechas)} cosechas`],
    ["Frutos cosechados", num(r.resumen.frutos), `${num(r.resumen.descartados)} descartados (${pct(r.resumen.porcentajeDescarte)})`],
    ["Peso por fruto", kgFruto(r.resumen.pesoPromedioFrutoKg), `Calidad buena: ${pct(r.resumen.porcentajeCalidadBuena)}`],
    ["Promedio por planta", kg(r.resumen.promedioPorPlantaKg), `${r.resumen.plantasConCosecha} de ${r.resumen.totalPlantas} plantas con cosechas`],
  ];
  const anchoTarjeta = (ancho - MARGEN * 2 - 3 * 4) / 4;
  tarjetas.forEach(([t, v, s], i) => {
    const x = MARGEN + i * (anchoTarjeta + 4);
    doc.setFillColor(...NEUTRO).setDrawColor(...BORDE).setLineWidth(0.2).roundedRect(x, y, anchoTarjeta, 21, 2, 2, "FD");
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GRIS).text(t, x + 3, y + 5);
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...TEXTO).text(v, x + 3, y + 12.5);
    doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(...GRIS);
    doc.text(doc.splitTextToSize(s, anchoTarjeta - 5), x + 3, y + 17);
  });
  y += 26;
  if (r.sinPlanta) {
    parrafo(
      `Incluye ${num(r.sinPlanta.cosechas)} cosecha(s) registradas para todo el lote, sin planta (${kg(r.sinPlanta.pesoKg)}, ${num(r.sinPlanta.frutos)} frutos), que no se reparten entre las plantas.`,
    );
  }

  // ---------------------------------------------------------- 2. plantas
  const conCosechas = r.plantas.filter((p) => p.cosechas > 0);
  titulo(
    "2. Rendimiento por planta",
    conCosechas.length
      ? `Plantas con cosechas en el período, de mayor a menor peso. ${r.plantas.length - conCosechas.length} plantas del lote no tuvieron cosechas.`
      : "Ninguna planta tuvo cosechas registradas por planta en el período.",
  );
  if (conCosechas.length) {
    imagen(graficoPlantas(r.plantas, r.resumen.promedioPorPlantaKg, r.lote.codigo, PDF));
    tabla(
      ["Planta", "Ubicación", "Cosechas", "Frutos", "Peso", "Peso/fruto", "Descarte", "Calidad buena", "Vs. promedio", "Última"],
      conCosechas.map((p) => [
        p.codigo,
        p.fila !== null ? `F${p.fila} · C${p.columna}` : "—",
        num(p.cosechas),
        num(p.frutos),
        kg(p.pesoKg),
        kgFruto(p.pesoPromedioFrutoKg),
        pct(p.porcentajeDescarte),
        pct(p.porcentajeCalidadBuena),
        diferencia(p.vsPromedio),
        fechaCorta(p.ultimaCosecha),
      ]),
      [2, 3, 4, 5, 6, 7, 8],
    );
  }

  // ---------------------------------------------------------- 3. por mes (gráfico simple + tabla)
  const porMes = new Map(r.porMes.map((m) => [m.mes, m]));
  const meses = mesesEntre(r.periodo.desde, r.periodo.hasta).map(
    (mes) => porMes.get(mes) ?? { mes, cosechas: 0, frutos: 0, pesoKg: 0, descartados: 0 },
  );
  const grafMeses = r.porMes.length ? graficoMeses(meses, r.lote.codigo, "", PDF) : null;
  if (grafMeses) espacio(altoImagen(grafMeses) + 22); // título y gráfico en la misma página
  titulo("3. Producción por mes", "Peso cosechado en el lote, según la fecha de realización de cada cosecha.");
  if (r.porMes.length) {
    imagen(grafMeses);
    tabla(
      ["Mes", "Cosechas", "Frutos", "Descartados", "Peso"],
      r.porMes.map((m) => [mesCorto(m.mes), num(m.cosechas), num(m.frutos), num(m.descartados), kg(m.pesoKg)]),
      [1, 2, 3, 4],
    );
  } else {
    parrafo("Sin cosechas en el período.");
  }

  // ---------------------------------------------------------- 4. estado del cultivo
  doc.addPage();
  y = 18;
  titulo(
    "4. Estado del cultivo",
    `Plantas del lote: ${e.plantas.total} (${Object.entries(e.plantas.porEstado)
      .map(([k, v]) => `${v} ${textoEstadoPlanta(k).toLowerCase()}${v !== 1 && k !== "EN_PRODUCCION" ? "s" : ""}`)
      .join(", ")}).`,
  );

  doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(...TEXTO);
  doc.text("Situaciones que requieren atención", MARGEN, y);
  y += 3;
  if (e.alertas.length) {
    tabla(
      ["Prioridad", "Situación", "Detalle"],
      e.alertas.map((a) => [textoNivel(a.nivel), a.titulo, a.detalle]),
      [],
      { 0: 20, 1: 60 },
    );
  } else {
    y += 2;
    parrafo("No hay situaciones que requieran atención en el período.");
  }

  // Sanidad
  titulo("5. Sanidad de las plantas", "Enfermedades y plagas registradas en el módulo Fitosanitario durante el período.");
  if (e.sanidad.afectaciones.length) {
    tabla(
      ["Afectación", "Planta", "Detectada", "Estado", "Tratamientos", "Último seguimiento"],
      e.sanidad.afectaciones.map((a) => [
        `${a.nombre} (${a.tipo === "PLAGA" ? "plaga" : "enfermedad"})`,
        a.planta.codigo,
        `${fechaCorta(a.fechaDeteccion)} · ${textoSeveridad(a.severidadInicial).toLowerCase()}`,
        textoEstadoAfectacion(a.estado, a.severidadActual ?? a.severidadInicial),
        a.tratamientos.length
          ? a.tratamientos
              .map((t) => `${fechaCorta(t.fecha)}: ${t.insumo ?? t.producto ?? "—"}${t.dosis !== null ? ` (${es(t.dosis, 2)} ${t.unidad ?? ""})` : ""}`)
              .join("\n")
          : "Sin tratamiento",
        a.seguimientos.length
          ? (() => {
              const s = a.seguimientos[a.seguimientos.length - 1];
              return `${fechaCorta(s.fecha)}: ${textoResultado(s.resultado)}`;
            })()
          : "—",
      ]),
      [],
      { 0: 34, 1: 30 },
    );
    const { afectadas, sanas } = e.sanidad.comparacion;
    tabla(
      ["Rendimiento según la sanidad", "Plantas con cosechas", "Peso promedio por planta", "Peso por fruto"],
      [
        ["Con afectaciones", num(afectadas.plantas), kg(afectadas.pesoKgPromedio), kgFruto(afectadas.pesoPromedioFrutoKg)],
        ["Sanas", num(sanas.plantas), kg(sanas.pesoKgPromedio), kgFruto(sanas.pesoPromedioFrutoKg)],
      ],
      [1, 2, 3],
    );
  } else {
    parrafo("Sin enfermedades ni plagas registradas en el período.");
  }

  // Clima
  titulo(
    "6. Condiciones ambientales",
    e.clima ? `${e.clima.estaciones.map((x) => x.nombre).join(", ")} (módulo Monitoreo ambiental).` : undefined,
  );
  if (e.clima) {
    tabla(
      ["Variable", "Lecturas", "Promedio", "Mínimo", "Máximo", "Umbral de alerta", "Días fuera del umbral"],
      e.clima.sensores.map((s) => [
        s.nombre,
        num(s.lecturas),
        `${es(s.promedio)} ${s.unidad ?? ""}`,
        `${es(s.minimo)} ${s.unidad ?? ""}`,
        `${es(s.maximo)} ${s.unidad ?? ""}`,
        `${es(s.umbralMin)}–${es(s.umbralMax)} ${s.unidad ?? ""}`,
        `${num(s.diasFueraDeRango)} (${num(s.lecturasFueraDeRango)} lecturas)`,
      ]),
      [1, 2, 3, 4],
    );
    const estacion = e.clima.estaciones.map((x) => x.nombre).join(", ");
    for (const s of e.clima.sensores.filter((x) => x.tipo === "TEMPERATURA" || x.tipo === "HUMEDAD")) {
      imagen(graficoSensor(s, estacion, PDF), `${s.nombre} diaria`);
    }
  } else {
    parrafo("El lote no tiene una estación de monitoreo instalada.");
  }

  // Insumos
  titulo("7. Manejo aplicado: insumos", "Insumos usados en las tareas del lote y en los tratamientos fitosanitarios del período.");
  const tratamientos = e.sanidad.afectaciones.flatMap((a) =>
    a.tratamientos.map((t) => [
      t.insumo ?? t.producto ?? "—",
      "Tratamiento fitosanitario",
      t.dosis !== null ? `${es(t.dosis, 2)} ${t.unidad ?? ""}` : "—",
      `${a.nombre} · planta ${a.planta.codigo}`,
      fechaCorta(t.fecha),
    ]),
  );
  const filasInsumos = [
    ...e.insumos.map((i) => [
      i.nombre,
      i.categoria.charAt(0) + i.categoria.slice(1).toLowerCase(),
      `${es(i.cantidad, 2)} ${i.unidad}`,
      `${i.actividades ?? "—"} · ${i.tareas} ${i.tareas === 1 ? "tarea" : "tareas"}`,
      i.primera === i.ultima ? fechaCorta(i.ultima) : `${fechaCorta(i.primera)} – ${fechaCorta(i.ultima)}`,
    ]),
    ...tratamientos,
  ];
  if (filasInsumos.length) tabla(["Insumo", "Tipo", "Cantidad / dosis", "Uso", "Fecha"], filasInsumos, [2]);
  else parrafo("No se registraron insumos en el período.");

  // Actividades
  titulo("8. Actividades registradas", "Etapas del ciclo registradas por los estudiantes en el período.");
  if (e.actividades.length) {
    tabla(
      ["Actividad", "Registros", "Plantas", "De todo el lote", "Última"],
      e.actividades.map((a) => [a.tipo, num(a.registros), num(a.plantas), num(a.deTodoElLote), fechaCorta(a.ultima)]),
      [1, 2, 3],
    );
  } else {
    parrafo("Sin actividades registradas en el período.");
  }

  y += 2;
  parrafo(NOTA_ANALISIS);

  // ---------------------------------------------------------- pie de página
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDE).setLineWidth(0.2).line(MARGEN, alto - 11, ancho - MARGEN, alto - 11);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...GRIS);
    doc.text(`AgroGestión · Producción — ${r.lote.codigo} · ${r.lote.nombre}`, MARGEN, alto - 7);
    doc.text(`Página ${i} de ${total}`, ancho - MARGEN, alto - 7, { align: "right" });
  }

  return doc.output("blob");
}

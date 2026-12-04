import type { Workbook, Worksheet } from "exceljs";
import type { ImagenGrafico } from "./graficos";

/** Piezas comunes de los Excel (lote, planta y terreno). */
export const VERDE = "FF1B4332";
export const NEUTRO = "FFF8F9FA";
export const GRIS = "FF687076";
export const FMT_KG = '#,##0.00 "kg"';
export const FMT_KG3 = '#,##0.000 "kg"';
export const FMT_PCT = '0.0 "%"';
export const FMT_DIF = '+0.0 "%";-0.0 "%";0 "%"';
export const FMT_ENTERO = "#,##0";
export const FMT_FECHA = "dd/mm/yyyy";

/** «2026-10-20» → fecha de Excel (sin desfase de zona horaria). */
export const fecha = (f: string | null) => {
  if (!f) return null;
  const [a, m, d] = f.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};

export interface Columna {
  titulo: string;
  ancho: number;
  formato?: string;
}

/** Hoja con encabezado verde, filtros, filas alternas y columnas con formato. */
export function hojaTabla(ws: Worksheet, columnas: Columna[], filas: unknown[][], filaInicio = 1) {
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

/** Hoja «Resumen»: título, subtítulo y pares dato–valor (una fila vacía = separador). */
export function hojaResumen(
  wb: Workbook,
  titulo: string,
  datos: [string, unknown, string?][],
  nota?: string,
) {
  const res = wb.addWorksheet("Resumen");
  res.columns = [{ width: 38 }, { width: 46 }];
  const t = res.getCell("A1");
  t.value = titulo;
  t.font = { bold: true, size: 16, color: { argb: VERDE } };
  res.getCell("A2").value = "AgroGestión · Producción";
  res.getCell("A2").font = { color: { argb: GRIS } };
  datos.forEach(([k, v, f], i) => {
    const fila = res.getRow(4 + i);
    fila.getCell(1).value = k;
    fila.getCell(1).font = { bold: true };
    fila.getCell(2).value = v as never;
    if (f) fila.getCell(2).numFmt = f;
    fila.getCell(2).alignment = { horizontal: "left" };
  });
  if (nota) {
    const n = 4 + datos.length + 1;
    const celda = res.getCell(`A${n}`);
    celda.value = nota;
    celda.font = { italic: true, color: { argb: GRIS } };
    res.mergeCells(`A${n}:B${n + 2}`);
    celda.alignment = { wrapText: true, vertical: "top" };
  }
  return res;
}

/** Hoja «Gráficos»: encabezado verde y las imágenes una debajo de otra. */
export function hojaGraficos(wb: Workbook, titulo: string, nota: string, graficos: (ImagenGrafico | null)[]) {
  const lista = graficos.filter((g): g is ImagenGrafico => g !== null);
  const gr = wb.addWorksheet("Gráficos", {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  gr.getColumn(1).width = 2;
  for (let c = 2; c <= 16; c++) gr.getColumn(c).width = 11;
  gr.mergeCells("B1:P1");
  const cabecera = gr.getCell("B1");
  cabecera.value = titulo;
  cabecera.font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
  cabecera.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
  cabecera.alignment = { vertical: "middle", indent: 1 };
  gr.getRow(1).height = 30;
  gr.mergeCells("B2:P2");
  gr.getCell("B2").value = nota;
  gr.getCell("B2").font = { italic: true, color: { argb: GRIS } };
  if (!lista.length) gr.getCell("B4").value = "No hay datos suficientes para dibujar gráficos en el período.";
  let fila = 3; // las imágenes se ubican por fila (base 0) y miden ~20 px por fila
  const ANCHO_IMG = 820;
  for (const g of lista) {
    const alto = Math.round((g.alto / g.ancho) * ANCHO_IMG);
    const id = wb.addImage({ base64: g.dataUrl, extension: "png" });
    gr.addImage(id, { tl: { col: 1, row: fila }, ext: { width: ANCHO_IMG, height: alto } });
    fila += Math.ceil(alto / 20) + 2;
  }
  return gr;
}

/** Libro listo para descargar. */
export async function aBlob(wb: Workbook) {
  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

import type { jsPDF as JsPDF } from "jspdf";
import type { ImagenGrafico } from "./graficos";

/** Piezas comunes de los PDF de planta y de terreno (mismo estilo que el del lote). */
export const VERDE: [number, number, number] = [27, 67, 50]; // #1B4332
export const HOJA: [number, number, number] = [59, 138, 51]; // #3B8A33 (datos)
export const NEUTRO: [number, number, number] = [248, 249, 250]; // #F8F9FA
export const TEXTO: [number, number, number] = [27, 29, 30];
export const GRIS: [number, number, number] = [104, 112, 118];
export const BORDE: [number, number, number] = [222, 226, 230];
export const MARGEN = 14;
/** En el PDF los gráficos van sin título (ya lo pone la sección) y más angostos, para que las letras se lean. */
export const OPC_PDF = { ancho: 760, conTitulo: false };

/** La fuente estándar del PDF no tiene algunos signos (− y espacios finos): se cambian por equivalentes. */
export const limpio = (s: string) => s.replace(/[  ]/g, " ").replace(/−/g, "-");

export interface Encabezado {
  /** «Reporte de producción de la planta» */
  titulo: string;
  /** Primera y segunda línea bajo el título (qué y qué período). */
  lineas: [string, string];
  generadoPor: string;
  generadoEn: Date;
  /** Texto del pie de cada página. */
  pie: string;
}

type AutoTable = (doc: JsPDF, opciones: Record<string, unknown>) => void;

/** Documento A4 con encabezado verde, títulos de sección, tablas, gráficos y pie de página. */
export class DocumentoPdf {
  y = 0;
  private constructor(
    readonly doc: JsPDF,
    private readonly autoTable: AutoTable,
    private readonly enc: Encabezado,
  ) {}

  get ancho() {
    return this.doc.internal.pageSize.getWidth();
  }
  get alto() {
    return this.doc.internal.pageSize.getHeight();
  }

  static async crear(enc: Encabezado) {
    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const pdf = new DocumentoPdf(new jsPDF({ unit: "mm", format: "a4" }), autoTable as unknown as AutoTable, enc);
    pdf.encabezado();
    return pdf;
  }

  private encabezado() {
    const { doc, ancho, enc } = this;
    doc.setFillColor(...VERDE).rect(0, 0, ancho, 34, "F");
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(116, 195, 101);
    doc.text("AGROGESTIÓN · PRODUCCIÓN", MARGEN, 10);
    doc.setFontSize(16).setTextColor(255);
    doc.text(enc.titulo, MARGEN, 18);
    doc.setFont("helvetica", "normal").setFontSize(9.5);
    doc.text(limpio(enc.lineas[0]), MARGEN, 24.5);
    doc.text(limpio(enc.lineas[1]), MARGEN, 29.5);
    doc.setFontSize(8).setTextColor(210, 230, 215);
    doc.text(limpio(`Generado el ${enc.generadoEn.toLocaleString("es-EC", { dateStyle: "long", timeStyle: "short" })}`), ancho - MARGEN, 10, {
      align: "right",
    });
    doc.text(`por ${enc.generadoPor}`, ancho - MARGEN, 14, { align: "right" });
    this.y = 42;
  }

  /** Si no cabe lo que viene, pasa a la página siguiente. */
  espacio(necesario: number) {
    if (this.y + necesario > this.alto - 18) this.nuevaPagina();
  }

  nuevaPagina() {
    this.doc.addPage();
    this.y = 18;
  }

  titulo(texto: string, sub?: string) {
    const { doc } = this;
    this.espacio(36); // el título nunca queda solo al final de la página
    this.y += 4;
    doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...VERDE);
    doc.text(texto, MARGEN, this.y);
    doc.setDrawColor(...HOJA).setLineWidth(0.6).line(MARGEN, this.y + 1.8, MARGEN + 18, this.y + 1.8);
    this.y += 6;
    if (sub) {
      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...GRIS);
      const lineas = doc.splitTextToSize(limpio(sub), this.ancho - MARGEN * 2);
      doc.text(lineas, MARGEN, this.y);
      this.y += lineas.length * 3.6 + 1;
    }
  }

  tabla(cabecera: string[], filas: (string | number)[][], derecha: number[] = [], anchos?: Record<number, number>, resaltarFila?: number) {
    this.autoTable(this.doc, {
      startY: this.y,
      head: [cabecera],
      body: filas.map((f) => f.map((c) => limpio(String(c)))),
      margin: { left: MARGEN, right: MARGEN, top: 18, bottom: 18 },
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 1.8, textColor: TEXTO, lineColor: BORDE, lineWidth: 0.2 },
      headStyles: { fillColor: VERDE, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: NEUTRO },
      columnStyles: Object.fromEntries([
        ...derecha.map((i) => [i, { halign: "right" as const }]),
        ...Object.entries(anchos ?? {}).map(([i, w]) => [
          Number(i),
          { cellWidth: w, ...(derecha.includes(Number(i)) ? { halign: "right" as const } : {}) },
        ]),
      ]),
      didParseCell: (c: { section: string; row: { index: number }; cell: { styles: Record<string, unknown> } }) => {
        if (resaltarFila !== undefined && c.section === "body" && c.row.index === resaltarFila) {
          c.cell.styles.fontStyle = "bold";
          c.cell.styles.fillColor = [226, 239, 223];
        }
      },
    });
    this.y = (this.doc as JsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  altoImagen(g: ImagenGrafico) {
    return (g.alto / g.ancho) * (this.ancho - MARGEN * 2);
  }

  /** Inserta un gráfico a todo el ancho; si no cabe, pasa a la página siguiente. */
  imagen(g: ImagenGrafico | null, rotulo?: string) {
    if (!g) return;
    const { doc } = this;
    const w = this.ancho - MARGEN * 2;
    const h = this.altoImagen(g);
    this.espacio(h + 3 + (rotulo ? 5 : 0)); // el rótulo nunca queda separado de su gráfico
    if (rotulo) {
      doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(...TEXTO);
      doc.text(rotulo, MARGEN, this.y + 2);
      this.y += 5;
    }
    doc.addImage(g.dataUrl, "PNG", MARGEN, this.y, w, h, undefined, "FAST");
    this.y += h + 3;
  }

  /** Título de sección pegado a su gráfico (no se separan entre páginas). */
  tituloConGrafico(texto: string, sub: string, g: ImagenGrafico | null) {
    if (g) this.espacio(this.altoImagen(g) + 22);
    this.titulo(texto, sub);
    this.imagen(g);
  }

  parrafo(texto: string, color = GRIS) {
    const { doc } = this;
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...color);
    const lineas = doc.splitTextToSize(limpio(texto), this.ancho - MARGEN * 2);
    this.espacio(lineas.length * 3.8 + 2);
    doc.text(lineas, MARGEN, this.y);
    this.y += lineas.length * 3.8 + 2;
  }

  /** Fila de 4 tarjetas: [título, valor, detalle]. */
  tarjetas(lista: [string, string, string][]) {
    const { doc } = this;
    this.espacio(26);
    const n = lista.length;
    const anchoTarjeta = (this.ancho - MARGEN * 2 - (n - 1) * 4) / n;
    lista.forEach(([t, v, s], i) => {
      const x = MARGEN + i * (anchoTarjeta + 4);
      doc.setFillColor(...NEUTRO).setDrawColor(...BORDE).setLineWidth(0.2).roundedRect(x, this.y, anchoTarjeta, 21, 2, 2, "FD");
      doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GRIS).text(limpio(t), x + 3, this.y + 5);
      doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...TEXTO).text(limpio(v), x + 3, this.y + 12.5);
      doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(...GRIS);
      doc.text(doc.splitTextToSize(limpio(s), anchoTarjeta - 5), x + 3, this.y + 17);
    });
    this.y += 26;
  }

  /** Pie en todas las páginas y archivo final. */
  terminar(): Blob {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setDrawColor(...BORDE).setLineWidth(0.2).line(MARGEN, this.alto - 11, this.ancho - MARGEN, this.alto - 11);
      doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...GRIS);
      doc.text(limpio(this.enc.pie), MARGEN, this.alto - 7);
      doc.text(`Página ${i} de ${total}`, this.ancho - MARGEN, this.alto - 7, { align: "right" });
    }
    return doc.output("blob");
  }
}

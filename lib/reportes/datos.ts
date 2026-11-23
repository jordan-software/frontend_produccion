import { estado, produccion, type EstadoLote, type FiltroRendimiento, type RendimientoLote, type RendimientoPlanta } from "@/services/produccion";

/** Todo lo que lleva un reporte del lote (HU05). */
export interface DatosReporte {
  rendimiento: RendimientoLote;
  estado: EstadoLote;
  /** Detalle (cosechas) de cada planta que tuvo cosechas en el período. */
  plantas: RendimientoPlanta[];
  generadoPor: string;
  generadoEn: Date;
}

/** Junta los datos del reporte desde backend-produccion (mismos endpoints de las pantallas). */
export async function cargarDatosReporte(loteId: number, filtro: FiltroRendimiento, generadoPor: string): Promise<DatosReporte> {
  const [rendimiento, est] = await Promise.all([produccion.rendimientoLote(loteId, filtro), estado.lote(loteId, filtro)]);
  const conCosechas = rendimiento.plantas.filter((p) => p.cosechas > 0);
  const plantas = await Promise.all(conCosechas.map((p) => produccion.rendimientoPlanta(p.id, filtro)));
  return { rendimiento, estado: est, plantas, generadoPor, generadoEn: new Date() };
}

/** Nombre del archivo: reporte-produccion_T001-L2_2025-12-01_2026-11-19.pdf */
export const nombreArchivo = (d: DatosReporte, extension: "pdf" | "xlsx") =>
  `reporte-produccion_${d.rendimiento.lote.codigo}_${d.rendimiento.periodo.desde}_${d.rendimiento.periodo.hasta}.${extension}`.replace(
    /[^\w.-]+/g,
    "-",
  );

/** Descarga un archivo generado en el navegador. */
export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ------------------------------------------------------------------ textos comunes

const SEVERIDAD: Record<string, string> = { LEVE: "Leve", MODERADA: "Moderada", SEVERA: "Severa" };
const RESULTADO: Record<string, string> = {
  MEJORO: "Mejoró",
  SIN_CAMBIOS: "Sin cambios",
  EMPEORO: "Empeoró",
  CONTROLADA: "Controlada",
  DESCARTADA: "Descartada",
};
const ESTADO_PLANTA: Record<string, string> = {
  EN_PRODUCCION: "En producción",
  ACTIVA: "Activa",
  ENFERMA: "Enferma",
  INACTIVA: "Inactiva",
};
const NIVEL: Record<string, string> = { CRITICO: "Crítico", ALTO: "Alto", MEDIO: "Medio" };

export const textoSeveridad = (s: string | null) => (s ? SEVERIDAD[s] ?? s : "—");
export const textoResultado = (s: string | null) => (s ? RESULTADO[s] ?? s : "—");
export const textoEstadoPlanta = (s: string) => ESTADO_PLANTA[s] ?? s;
export const textoNivel = (s: string) => NIVEL[s] ?? s;
export const textoEstadoAfectacion = (estado: string, severidad: string | null) =>
  estado === "ACTIVA" ? `Activa · ${textoSeveridad(severidad)}` : estado === "CONTROLADA" ? "Controlada" : "Descartada";

export const NOTA_ANALISIS =
  "Los datos se presentan uno al lado del otro para el análisis del docente; no indican por sí solos relaciones de causa entre la sanidad, el clima, los insumos y el rendimiento.";
  
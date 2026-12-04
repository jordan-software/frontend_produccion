import {
  estado,
  produccion,
  type EstadoLote,
  type FiltroRendimiento,
  type NivelAlerta,
  type Periodo,
  type ProduccionMes,
  type RendimientoLote,
  type RendimientoPlanta,
} from "@/services/produccion";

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

// ------------------------------------------------------------------ reporte por planta

/** Todo lo que lleva el reporte de una planta: su detalle y el lote para compararla. */
export interface DatosReportePlanta {
  planta: RendimientoPlanta;
  lote: RendimientoLote;
  generadoPor: string;
  generadoEn: Date;
}

export async function cargarDatosPlanta(plantaId: number, filtro: FiltroRendimiento, generadoPor: string): Promise<DatosReportePlanta> {
  const planta = await produccion.rendimientoPlanta(plantaId, filtro);
  const lote = await produccion.rendimientoLote(planta.planta.lote.id, filtro);
  return { planta, lote, generadoPor, generadoEn: new Date() };
}

/** Puesto de la planta en el lote según el peso cosechado (1 = la que más produjo). */
export function puestoEnLote(d: DatosReportePlanta) {
  const conCosechas = d.lote.plantas.filter((p) => p.cosechas > 0).sort((a, b) => b.pesoKg - a.pesoKg);
  const i = conCosechas.findIndex((p) => p.id === d.planta.planta.id);
  return { puesto: i >= 0 ? i + 1 : null, de: conCosechas.length };
}

/** Diferencia en % frente al promedio (null si no se puede comparar). */
export const frente = (valor: number | null, promedio: number | null) =>
  valor === null || !promedio ? null : Math.round(((valor - promedio) / promedio) * 1000) / 10;

// ------------------------------------------------------------------ reporte general del terreno

export interface LoteDelTerreno {
  rendimiento: RendimientoLote;
  /** Puede faltar si el estado del lote no se pudo consultar (Fitosanitario o Monitoreo caídos). */
  estado: EstadoLote | null;
  /** Peso de las cosechas registradas por planta (sin las de todo el lote). */
  pesoPlantasKg: number;
  /** Promedio por planta del lote frente al promedio del terreno, en %. */
  vsTerreno: number | null;
  alertas: Record<NivelAlerta, number>;
}

export interface DatosReporteTerreno {
  terreno: { id: number; codigo: string; nombre: string };
  periodo: Periodo;
  lotes: LoteDelTerreno[];
  total: {
    lotes: number;
    plantas: number;
    plantasConCosecha: number;
    cosechas: number;
    frutos: number;
    descartados: number;
    pesoKg: number;
    promedioPorPlantaKg: number | null;
    pesoPromedioFrutoKg: number | null;
    porcentajeDescarte: number | null;
    afectacionesActivas: number;
    alertas: Record<NivelAlerta, number>;
    /** Lotes cuyo estado no se pudo consultar. */
    sinEstado: number;
  };
  porMes: ProduccionMes[];
  generadoPor: string;
  generadoEn: Date;
}

const redondear = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** Junta el rendimiento y el estado de cada lote del terreno (mismos endpoints de las pantallas). */
export async function cargarDatosTerreno(terrenoId: number, filtro: FiltroRendimiento, generadoPor: string): Promise<DatosReporteTerreno> {
  const terreno = (await produccion.lotes()).find((t) => t.id === terrenoId);
  if (!terreno) throw new Error("No se encontró el terreno.");
  if (!terreno.lotes.length) throw new Error("El terreno no tiene lotes registrados.");

  const crudos = await Promise.all(
    terreno.lotes.map(async (l) => {
      const [rendimiento, est] = await Promise.all([
        produccion.rendimientoLote(l.id, filtro),
        estado.lote(l.id, filtro).catch(() => null),
      ]);
      return { rendimiento, estado: est };
    }),
  );

  const sumar = (f: (r: RendimientoLote) => number) => crudos.reduce((s, c) => s + f(c.rendimiento), 0);
  const plantasConCosecha = sumar((r) => r.resumen.plantasConCosecha);
  const pesoPlantas = sumar((r) => r.plantas.reduce((s, p) => s + p.pesoKg, 0));
  const frutos = sumar((r) => r.resumen.frutos);
  const descartados = sumar((r) => r.resumen.descartados);
  const pesoKg = sumar((r) => r.resumen.pesoKg);
  const promedioPorPlantaKg = plantasConCosecha > 0 ? redondear(pesoPlantas / plantasConCosecha) : null;

  const contarAlertas = (e: EstadoLote | null) => {
    const n: Record<NivelAlerta, number> = { CRITICO: 0, ALTO: 0, MEDIO: 0 };
    e?.alertas.forEach((a) => n[a.nivel]++);
    return n;
  };
  const lotes: LoteDelTerreno[] = crudos.map((c) => ({
    ...c,
    pesoPlantasKg: c.rendimiento.plantas.reduce((s, p) => s + p.pesoKg, 0),
    vsTerreno: frente(c.rendimiento.resumen.promedioPorPlantaKg, promedioPorPlantaKg),
    alertas: contarAlertas(c.estado),
  }));

  // Producción por mes del terreno: suma de los meses de cada lote.
  const meses = new Map<string, ProduccionMes>();
  for (const c of crudos) {
    for (const m of c.rendimiento.porMes) {
      const a = meses.get(m.mes) ?? { mes: m.mes, cosechas: 0, frutos: 0, pesoKg: 0, descartados: 0 };
      meses.set(m.mes, {
        mes: m.mes,
        cosechas: a.cosechas + m.cosechas,
        frutos: a.frutos + m.frutos,
        pesoKg: redondear(a.pesoKg + m.pesoKg),
        descartados: a.descartados + m.descartados,
      });
    }
  }

  return {
    terreno: { id: terreno.id, codigo: terreno.codigo, nombre: terreno.nombre },
    periodo: crudos[0].rendimiento.periodo,
    lotes,
    total: {
      lotes: lotes.length,
      plantas: sumar((r) => r.resumen.totalPlantas),
      plantasConCosecha,
      cosechas: sumar((r) => r.resumen.cosechas),
      frutos,
      descartados,
      pesoKg: redondear(pesoKg),
      promedioPorPlantaKg,
      pesoPromedioFrutoKg: frutos > 0 ? redondear(pesoKg / frutos, 3) : null,
      porcentajeDescarte: frutos + descartados > 0 ? redondear((descartados / (frutos + descartados)) * 100) : null,
      afectacionesActivas: lotes.reduce((s, l) => s + (l.estado?.sanidad.activas ?? 0), 0),
      alertas: {
        CRITICO: lotes.reduce((s, l) => s + l.alertas.CRITICO, 0),
        ALTO: lotes.reduce((s, l) => s + l.alertas.ALTO, 0),
        MEDIO: lotes.reduce((s, l) => s + l.alertas.MEDIO, 0),
      },
      sinEstado: lotes.filter((l) => !l.estado).length,
    },
    porMes: [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes)),
    generadoPor,
    generadoEn: new Date(),
  };
}

const archivo = (partes: string[], extension: "pdf" | "xlsx") => `${partes.join("_")}.${extension}`.replace(/[^\w.-]+/g, "-");

export const nombreArchivoPlanta = (d: DatosReportePlanta, extension: "pdf" | "xlsx") =>
  archivo(["reporte-planta", d.planta.planta.codigo, d.planta.periodo.desde, d.planta.periodo.hasta], extension);

export const nombreArchivoTerreno = (d: DatosReporteTerreno, extension: "pdf" | "xlsx") =>
  archivo(["reporte-terreno", d.terreno.codigo, d.periodo.desde, d.periodo.hasta], extension);

/** Texto del período para los encabezados. */
export const textoCosechasIncluidas = (p: Periodo) => (p.soloValidados ? "solo cosechas validadas" : "cosechas registradas y validadas");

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
  
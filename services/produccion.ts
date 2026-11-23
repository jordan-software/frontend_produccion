import { apiFetch } from "./api";

/** Usuario de la sesión (GET /sesion de backend-produccion). */
export interface PerfilSesion {
  id: number;
  nombres: string;
  apellidos: string;
  correo: string;
  rol: string;
  permisos: string[];
}

// ------------------------------------------------------------------ rendimiento (HU02)

export interface LoteResumen {
  id: number;
  codigo: string;
  nombre: string;
  estado: string;
  etapa: string;
  plantas: number;
  cosechas: number;
}

export interface Terreno {
  id: number;
  codigo: string;
  nombre: string;
  estado: string;
  lotes: LoteResumen[];
}

export interface Indicadores {
  cosechas: number;
  frutos: number;
  pesoKg: number;
  descartados: number;
  pesoPromedioFrutoKg: number | null;
  porcentajeDescarte: number | null;
  porcentajeCalidadBuena: number | null;
  ultimaCosecha: string | null;
}

export interface Periodo {
  desde: string;
  hasta: string;
  soloValidados: boolean;
}

export interface ProduccionMes {
  mes: string; // AAAA-MM
  cosechas: number;
  frutos: number;
  pesoKg: number;
  descartados: number;
}

export interface PlantaRendimiento extends Indicadores {
  id: number;
  codigo: string;
  fila: number | null;
  columna: number | null;
  estado: string;
  vsPromedio: number | null;
}

export interface RendimientoLote {
  lote: {
    id: number;
    codigo: string;
    nombre: string;
    estado: string;
    etapa: string;
    terreno: { id: number; codigo: string; nombre: string };
  };
  periodo: Periodo;
  resumen: Indicadores & { totalPlantas: number; plantasConCosecha: number; promedioPorPlantaKg: number | null };
  sinPlanta: Indicadores | null;
  plantas: PlantaRendimiento[];
  porMes: ProduccionMes[];
}

export interface Cosecha {
  id: number;
  tareaId: number;
  fecha: string;
  frutos: number;
  pesoKg: number;
  descartados: number;
  madurez: string | null;
  calidad: string | null;
  estado: "REGISTRADO" | "VALIDADO";
  estudiante: string | null;
  observaciones: string | null;
}

export interface RendimientoPlanta {
  planta: {
    id: number;
    codigo: string;
    fila: number | null;
    columna: number | null;
    estado: string;
    fechaSiembra: string | null;
    lote: { id: number; codigo: string; nombre: string };
    terreno: string;
  };
  periodo: Periodo;
  resumen: Indicadores;
  promedioLote: {
    plantasConCosecha: number;
    pesoKgPorPlanta: number | null;
    pesoPromedioFrutoKg: number | null;
    porcentajeDescarte: number | null;
  };
  porMes: ProduccionMes[];
  cosechas: Cosecha[];
}

/** Filtros del rendimiento. */
export interface FiltroRendimiento {
  desde: string;
  hasta: string;
  soloValidados: boolean;
}

const query = (f: FiltroRendimiento) =>
  new URLSearchParams({ desde: f.desde, hasta: f.hasta, soloValidados: String(f.soloValidados) }).toString();

/** Llamadas a backend-produccion. */
export const produccion = {
  perfil: () => apiFetch<PerfilSesion>("/sesion"),

  lotes: () => apiFetch<Terreno[]>("/rendimiento/lotes"),
  rendimientoLote: (id: number, f: FiltroRendimiento) =>
    apiFetch<RendimientoLote>(`/rendimiento/lotes/${id}?${query(f)}`),
  rendimientoPlanta: (id: number, f: FiltroRendimiento) =>
    apiFetch<RendimientoPlanta>(`/rendimiento/plantas/${id}?${query(f)}`),
};

// ------------------------------------------------------------------ estado del cultivo (HU04)

export type NivelAlerta = "CRITICO" | "ALTO" | "MEDIO";

export interface Afectacion {
  id: number;
  planta: { id: number; codigo: string; fila: number | null; columna: number | null };
  tipo: string; // ENFERMEDAD | PLAGA
  nombre: string;
  severidadInicial: string | null;
  severidadActual: string | null;
  fechaDeteccion: string;
  estado: "ACTIVA" | "CONTROLADA" | "DESCARTADA";
  fechaCierre: string | null;
  ultimoResultado: string | null;
  tratamientos: { fecha: string; producto: string | null; insumo: string | null; dosis: number | null; unidad: string | null }[];
  seguimientos: { fecha: string; resultado: string | null; severidad: string | null; observacion: string | null }[];
  observacion: string | null;
}

export interface GrupoComparacion {
  plantas: number;
  pesoKgPromedio: number | null;
  pesoPromedioFrutoKg: number | null;
}

export interface Sensor {
  id: number;
  tipo: string; // TEMPERATURA | HUMEDAD | PH
  nombre: string;
  unidad: string | null;
  umbralMin: number | null;
  umbralMax: number | null;
  lecturas: number;
  promedio: number | null;
  minimo: number | null;
  maximo: number | null;
  lecturasFueraDeRango: number;
  diasFueraDeRango: number;
  ultimaLectura: string | null;
  porDia: { dia: string; promedio: number; minimo: number; maximo: number }[];
}

export interface EstadoLote {
  lote: RendimientoLote["lote"];
  periodo: Periodo;
  plantas: { total: number; porEstado: Record<string, number> };
  alertas: { nivel: NivelAlerta; titulo: string; detalle: string }[];
  actividades: { tipo: string; registros: number; plantas: number; deTodoElLote: number; ultima: string | null }[];
  sanidad: {
    activas: number;
    controladas: number;
    plantasAfectadas: number;
    afectaciones: Afectacion[];
    comparacion: { afectadas: GrupoComparacion; sanas: GrupoComparacion };
  };
  clima: { estaciones: { id: number; nombre: string }[]; sensores: Sensor[] } | null;
  insumos: {
    id: number;
    nombre: string;
    categoria: string;
    unidad: string;
    cantidad: number;
    tareas: number;
    actividades: string | null;
    primera: string | null;
    ultima: string | null;
  }[];
}

export const estado = {
  lote: (id: number, f: FiltroRendimiento) => apiFetch<EstadoLote>(`/estado/lotes/${id}?${query(f)}`),
};
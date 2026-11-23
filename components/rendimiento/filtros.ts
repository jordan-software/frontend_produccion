"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { hoy, inicioMes, sumarMeses } from "@/lib/fechas";
import type { FiltroRendimiento } from "@/services/produccion";

export type Periodo = "12m" | "anio" | "trimestre" | "mes" | "otro";

export const PERIODOS: { id: Periodo; texto: string }[] = [
  { id: "12m", texto: "Últimos 12 meses" },
  { id: "anio", texto: "Este año" },
  { id: "trimestre", texto: "Últimos 3 meses" },
  { id: "mes", texto: "Este mes" },
  { id: "otro", texto: "Otro rango" },
];

/** Rango de fechas de un período (hasta hoy). */
export function rangoDe(periodo: Periodo, propio: { desde?: string | null; hasta?: string | null }) {
  const h = hoy();
  switch (periodo) {
    case "anio":
      return { desde: `${h.slice(0, 4)}-01-01`, hasta: h };
    case "trimestre":
      return { desde: sumarMeses(inicioMes(h), -2), hasta: h };
    case "mes":
      return { desde: inicioMes(h), hasta: h };
    case "otro":
      return { desde: propio.desde || sumarMeses(inicioMes(h), -11), hasta: propio.hasta || h };
    default:
      return { desde: sumarMeses(inicioMes(h), -11), hasta: h };
  }
}

/**
 * Filtros guardados en la URL (?lote=2&periodo=anio&solo=1), para que al
 * volver del detalle de una planta se conserve lo que eligió el docente.
 */
export function useFiltrosUrl() {
  const params = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();

  const periodo = (PERIODOS.some((p) => p.id === params.get("periodo")) ? params.get("periodo") : "12m") as Periodo;
  const loteParam = Number(params.get("lote"));
  const lote = Number.isInteger(loteParam) && loteParam > 0 ? loteParam : null;
  const soloValidados = params.get("solo") === "1";
  const desdeParam = params.get("desde");
  const hastaParam = params.get("hasta");

  const filtro: FiltroRendimiento = useMemo(
    () => ({ ...rangoDe(periodo, { desde: desdeParam, hasta: hastaParam }), soloValidados }),
    [periodo, desdeParam, hastaParam, soloValidados],
  );

  /** Cambia uno o varios filtros (null = quitarlo). */
  const cambiar = useCallback(
    (cambios: Record<string, string | null>) => {
      const nuevos = new URLSearchParams(params.toString());
      for (const [clave, valor] of Object.entries(cambios)) {
        if (valor === null || valor === "") nuevos.delete(clave);
        else nuevos.set(clave, valor);
      }
      router.replace(`${ruta}?${nuevos.toString()}`, { scroll: false });
    },
    [params, router, ruta],
  );

  return { lote, periodo, filtro, cambiar, query: params.toString() };
}

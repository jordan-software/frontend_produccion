"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { useSesion } from "@/components/sesion";
import { claseBotonSecundario, mensajeError } from "@/components/ui";
import {
  cargarDatosPlanta,
  cargarDatosReporte,
  cargarDatosTerreno,
  descargar,
  nombreArchivo,
  nombreArchivoPlanta,
  nombreArchivoTerreno,
} from "@/lib/reportes/datos";
import type { FiltroRendimiento } from "@/services/produccion";

type Formato = "pdf" | "xlsx";
type Alcance = "lote" | "planta" | "terreno";

const TITULO: Record<Alcance, string> = {
  planta: "Reporte de la planta",
  lote: "Reporte del lote",
  terreno: "Reporte general del terreno",
};

/**
 * HU05 – Descarga de reportes en PDF o Excel, con el período elegido en los filtros.
 * Según la pantalla ofrece el reporte de la planta, del lote y/o de todo el terreno.
 * El archivo se arma en el navegador.
 */
export function BotonReporte({
  filtro,
  loteId,
  plantaId,
  terrenoId,
}: {
  filtro: FiltroRendimiento;
  loteId?: number | null;
  plantaId?: number | null;
  terrenoId?: number | null;
}) {
  const { perfil } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [generando, setGenerando] = useState<{ alcance: Alcance; formato: Formato } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  const alcances = (
    [
      ["planta", plantaId],
      ["lote", loteId],
      ["terreno", terrenoId],
    ] as [Alcance, number | null | undefined][]
  ).filter(([, id]) => !!id) as [Alcance, number][];

  // Cierra el menú al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);

  const generar = async (alcance: Alcance, id: number, formato: Formato) => {
    setAbierto(false);
    setError(null);
    setGenerando({ alcance, formato });
    const usuario = `${perfil.nombres} ${perfil.apellidos}`;
    try {
      if (alcance === "planta") {
        const datos = await cargarDatosPlanta(id, filtro, usuario);
        const m = await import("@/lib/reportes/planta");
        descargar(formato === "pdf" ? await m.generarPdfPlanta(datos) : await m.generarExcelPlanta(datos), nombreArchivoPlanta(datos, formato));
      } else if (alcance === "terreno") {
        const datos = await cargarDatosTerreno(id, filtro, usuario);
        const m = await import("@/lib/reportes/terreno");
        descargar(formato === "pdf" ? await m.generarPdfTerreno(datos) : await m.generarExcelTerreno(datos), nombreArchivoTerreno(datos, formato));
      } else {
        const datos = await cargarDatosReporte(id, filtro, usuario);
        const blob =
          formato === "pdf"
            ? await (await import("@/lib/reportes/pdf")).generarPdf(datos)
            : await (await import("@/lib/reportes/excel")).generarExcel(datos);
        descargar(blob, nombreArchivo(datos, formato));
      }
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGenerando(null);
    }
  };

  if (!alcances.length) return null;

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        disabled={generando !== null}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className={claseBotonSecundario}
      >
        {generando ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        {generando
          ? `Generando ${generando.formato === "pdf" ? "PDF" : "Excel"}${alcances.length > 1 ? ` del ${generando.alcance}` : ""}…`
          : "Descargar reporte"}
        {!generando && <ChevronDown size={14} />}
      </button>

      {abierto && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-xl">
          {alcances.map(([alcance, id], i) => (
            <div key={alcance} className={i > 0 ? "mt-1 border-t border-border pt-1" : undefined}>
              {alcances.length > 1 && (
                <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{TITULO[alcance]}</p>
              )}
              <OpcionFormato
                formato="pdf"
                detalle={alcance === "terreno" ? "Comparación de todos los lotes" : "Reporte para imprimir o adjuntar"}
                onClick={() => generar(alcance, id, "pdf")}
              />
              <OpcionFormato
                formato="xlsx"
                detalle="Datos en hojas para filtrar y calcular"
                onClick={() => generar(alcance, id, "xlsx")}
              />
            </div>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="absolute right-0 mt-2 w-72 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
          No se pudo generar el reporte: {error}
        </p>
      )}
    </div>
  );
}

function OpcionFormato({ formato, detalle, onClick }: { formato: Formato; detalle: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-muted">
      {formato === "pdf" ? (
        <FileText size={18} className="mt-0.5 shrink-0 text-destructive" />
      ) : (
        <FileSpreadsheet size={18} className="mt-0.5 shrink-0 text-primary" />
      )}
      <span>
        <span className="block text-sm font-bold text-foreground">{formato === "pdf" ? "PDF" : "Excel"}</span>
        <span className="block text-xs text-muted-foreground">{detalle}</span>
      </span>
    </button>
  );
}

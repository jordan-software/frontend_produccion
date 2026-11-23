"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { useSesion } from "@/components/sesion";
import { claseBotonSecundario, mensajeError } from "@/components/ui";
import { cargarDatosReporte, descargar, nombreArchivo } from "@/lib/reportes/datos";
import type { FiltroRendimiento } from "@/services/produccion";

/**
 * HU05 – Descarga del reporte del lote en PDF o Excel, con el lote y el
 * período elegidos en los filtros. El archivo se arma en el navegador.
 */
export function BotonReporte({ loteId, filtro }: { loteId: number; filtro: FiltroRendimiento }) {
  const { perfil } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [generando, setGenerando] = useState<"pdf" | "xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);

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

  const generar = async (tipo: "pdf" | "xlsx") => {
    setAbierto(false);
    setError(null);
    setGenerando(tipo);
    try {
      const datos = await cargarDatosReporte(loteId, filtro, `${perfil.nombres} ${perfil.apellidos}`);
      const blob =
        tipo === "pdf"
          ? await (await import("@/lib/reportes/pdf")).generarPdf(datos)
          : await (await import("@/lib/reportes/excel")).generarExcel(datos);
      descargar(blob, nombreArchivo(datos, tipo));
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGenerando(null);
    }
  };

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
        {generando ? `Generando ${generando === "pdf" ? "PDF" : "Excel"}…` : "Descargar reporte"}
        {!generando && <ChevronDown size={14} />}
      </button>

      {abierto && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-xl">
          <button
            type="button"
            role="menuitem"
            onClick={() => generar("pdf")}
            className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-muted"
          >
            <FileText size={18} className="mt-0.5 shrink-0 text-destructive" />
            <span>
              <span className="block text-sm font-bold text-foreground">PDF</span>
              <span className="block text-xs text-muted-foreground">Reporte para imprimir o adjuntar</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => generar("xlsx")}
            className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-muted"
          >
            <FileSpreadsheet size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>
              <span className="block text-sm font-bold text-foreground">Excel</span>
              <span className="block text-xs text-muted-foreground">Datos en hojas para filtrar y calcular</span>
            </span>
          </button>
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
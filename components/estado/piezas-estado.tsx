import { AlertOctagon, AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Afectacion, NivelAlerta } from "@/services/produccion";

/** Colores de estado reservados: crítico, alto y medio (siempre con ícono y texto). */
export const NIVEL: Record<NivelAlerta, { texto: string; icono: typeof Info; clase: string; borde: string }> = {
  CRITICO: { texto: "Crítico", icono: AlertOctagon, clase: "bg-destructive/10 text-destructive", borde: "border-l-destructive" },
  ALTO: { texto: "Alto", icono: AlertTriangle, clase: "bg-warning/15 text-tertiary dark:text-warning", borde: "border-l-warning" },
  MEDIO: { texto: "Medio", icono: Info, clase: "bg-info/10 text-info", borde: "border-l-info" },
};

export function EtiquetaNivel({ nivel, texto }: { nivel: NivelAlerta; texto?: string }) {
  const n = NIVEL[nivel];
  const Icono = n.icono;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", n.clase)}>
      <Icono size={12} /> {texto ?? n.texto}
    </span>
  );
}

const SEVERIDAD: Record<string, string> = { LEVE: "Leve", MODERADA: "Moderada", SEVERA: "Severa" };
export const textoSeveridad = (s: string | null) => (s ? SEVERIDAD[s] ?? s : "—");

export const RESULTADO: Record<string, string> = {
  MEJORO: "Mejoró",
  SIN_CAMBIOS: "Sin cambios",
  EMPEORO: "Empeoró",
  CONTROLADA: "Controlada",
  DESCARTADA: "Descartada",
};

/** Estado de una afectación: activa (con su severidad), controlada o descartada. */
export function EstadoAfectacion({ a }: { a: Afectacion }) {
  if (a.estado === "CONTROLADA")
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-success/15 px-2 py-0.5 text-[11px] font-bold text-primary">
        <CheckCircle2 size={12} /> Controlada
      </span>
    );
  if (a.estado === "DESCARTADA")
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
        <XCircle size={12} /> Descartada
      </span>
    );
  const sev = a.severidadActual ?? a.severidadInicial;
  return (
    <EtiquetaNivel
      nivel={sev === "SEVERA" ? "CRITICO" : sev === "MODERADA" ? "ALTO" : "MEDIO"}
      texto={`Activa · ${textoSeveridad(sev)}`}
    />
  );
}
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Indicador grande (tarjeta de resumen). */
export function Indicador({
  titulo,
  valor,
  detalle,
  icono,
}: {
  titulo: string;
  valor: ReactNode;
  detalle?: ReactNode;
  icono: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold text-muted-foreground">{titulo}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icono}
        </span>
      </div>
      <p className="mt-2 text-3xl font-black tracking-tight text-foreground tabular-nums">{valor}</p>
      {detalle && <p className="mt-1.5 text-xs text-muted-foreground">{detalle}</p>}
    </div>
  );
}

/** Sección con título (tarjeta con encabezado). */
export function Seccion({
  titulo,
  descripcion,
  accion,
  children,
  className,
}: {
  titulo: string;
  descripcion?: string;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-sm", className)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-foreground">{titulo}</h2>
          {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  );
}

const ESTADO_PLANTA: Record<string, { texto: string; clase: string }> = {
  EN_PRODUCCION: { texto: "En producción", clase: "bg-success/20 text-primary" },
  ACTIVA: { texto: "Activa", clase: "bg-muted text-foreground" },
  ENFERMA: { texto: "Enferma", clase: "bg-destructive/10 text-destructive" },
  INACTIVA: { texto: "Inactiva", clase: "bg-muted text-muted-foreground" },
};

export function EstadoPlanta({ estado }: { estado: string }) {
  const e = ESTADO_PLANTA[estado] ?? { texto: estado, clase: "bg-muted text-muted-foreground" };
  return <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${e.clase}`}>{e.texto}</span>;
}

/** Estado del registro de cosecha: el docente lo valida en Gestión agronómica. */
export function EstadoRegistro({ estado }: { estado: string }) {
  return estado === "VALIDADO" ? (
    <span className="rounded-md bg-success/20 px-2 py-0.5 text-[11px] font-bold text-primary">Validado</span>
  ) : (
    <span className="rounded-md bg-info/15 px-2 py-0.5 text-[11px] font-bold text-info">Por validar</span>
  );
}

/** «+6 %» en verde, «−8,7 %» en rojo, con flecha (no solo color). */
export function Diferencia({ valor, texto }: { valor: number | null; texto: string }) {
  if (valor === null) return <span className="text-muted-foreground">—</span>;
  const arriba = valor > 0;
  const igual = valor === 0;
  return (
    <span
      className={cn(
        "font-bold tabular-nums whitespace-nowrap",
        igual ? "text-muted-foreground" : arriba ? "text-primary" : "text-destructive",
      )}
    >
      {igual ? "＝" : arriba ? "▲" : "▼"} {texto}
    </span>
  );
}

/** Caja del tooltip de los gráficos. */
export function CajaTooltip({ titulo, filas }: { titulo: string; filas: [string, string][] }) {
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-black text-foreground">{titulo}</p>
      {filas.map(([etiqueta, valor]) => (
        <p key={etiqueta} className="flex justify-between gap-4 text-muted-foreground">
          <span>{etiqueta}</span>
          <span className="font-bold text-foreground tabular-nums">{valor}</span>
        </p>
      ))}
    </div>
  );
}

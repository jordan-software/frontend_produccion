"use client";

import { ReactNode, useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Lock, RefreshCw } from "lucide-react";
import { useSesion } from "./sesion";

/** Clases comunes (las mismas de los demás módulos del sistema). */
export const claseControl =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50";

export const claseBoton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export const claseBotonSecundario =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-bold text-foreground transition-[background-color,transform] hover:bg-muted active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export function SinAcceso({ titulo }: { titulo: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <Lock size={26} />
      </div>
      <h1 className="text-lg font-black text-foreground">Sin acceso a {titulo}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        No tienes el permiso para este apartado. Pídele al administrador que te lo asigne.
      </p>
    </div>
  );
}

/** Muestra el contenido solo si el usuario tiene alguno de los permisos. */
export function RequierePermiso({
  permisos,
  titulo,
  children,
}: {
  permisos: string[];
  titulo: string;
  children: ReactNode;
}) {
  const { permisos: codigos } = useSesion();
  if (!permisos.some((p) => codigos.has(p))) return <SinAcceso titulo={titulo} />;
  return <>{children}</>;
}

export function Encabezado({
  icono,
  titulo,
  descripcion,
  acciones,
}: {
  icono: ReactNode;
  titulo: string;
  descripcion: string;
  acciones?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {icono}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight text-foreground">{titulo}</h1>
          <p className="text-sm text-muted-foreground">{descripcion}</p>
        </div>
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  children,
  className = "",
}: {
  etiqueta: string;
  ayuda?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-bold text-foreground">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-[11px] text-muted-foreground">{ayuda}</span>}
    </label>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm font-semibold text-muted-foreground">
      <Loader2 size={18} className="animate-spin text-primary" /> {texto}
    </div>
  );
}

export function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 px-6 py-10 text-center">
      <AlertCircle className="text-destructive" size={24} />
      <p className="text-sm font-semibold text-foreground">{mensaje}</p>
      <button type="button" onClick={onReintentar} className={claseBotonSecundario}>
        <RefreshCw size={14} /> Reintentar
      </button>
    </div>
  );
}

export function Vacio({
  icono,
  titulo,
  texto,
  accion,
}: {
  icono: ReactNode;
  titulo: string;
  texto: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        {icono}
      </div>
      <p className="text-sm font-bold text-foreground">{titulo}</p>
      <p className="max-w-sm text-xs text-muted-foreground">{texto}</p>
      {accion && <div className="mt-3">{accion}</div>}
    </div>
  );
}

/** Mensaje de un error de la API (o uno genérico). */
export const mensajeError = (e: unknown) =>
  e instanceof Error && e.message ? e.message : "Ocurrió un error inesperado";

/**
 * Carga datos con estado de carga, error y recarga. Mientras se recarga se
 * conservan los datos anteriores (la pantalla no parpadea).
 */
export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[] = []) {
  const [version, setVersion] = useState(0);
  const clave = JSON.stringify([...deps, version]);
  const [resultado, setResultado] = useState<{ clave: string | null; datos: T | null; error: string | null }>({
    clave: null,
    datos: null,
    error: null,
  });

  useEffect(() => {
    let vigente = true;
    cargar()
      .then((datos) => vigente && setResultado({ clave, datos, error: null }))
      .catch((e) => vigente && setResultado((r) => ({ clave, datos: r.datos, error: mensajeError(e) })));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { datos: resultado.datos, error: resultado.error, cargando: resultado.clave !== clave, recargar };
}
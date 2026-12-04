import type { PlantaRendimiento, Sensor } from "@/services/produccion";

/**
 * Gráficos de los reportes (PDF y Excel), dibujados con el canvas del navegador.
 * Devuelven una imagen PNG (data URL) con su tamaño, lista para insertar.
 */
export interface ImagenGrafico {
  dataUrl: string;
  ancho: number;
  alto: number;
}

export interface OpcionesGrafico {
  /** Ancho lógico en px: 1000 para Excel, ~760 para el PDF (letras más grandes al reducirse). */
  ancho?: number;
  /** El PDF ya tiene el título de la sección: ahí se dibuja sin título. */
  conTitulo?: boolean;
  /** Id de la planta que va resaltada (reporte por planta); las demás se dibujan en tono suave. */
  resaltar?: number;
}

const C = {
  verde: "#1b4332",
  dato: "#3b8a33",
  /** Las demás plantas cuando una va resaltada (reporte por planta). */
  datoSuave: "#b7d7b1",
  franja: "rgba(59,138,51,0.16)",
  fuera: "rgba(192,57,43,0.10)",
  texto: "#1b1d1e",
  gris: "#687076",
  borde: "#dee2e6",
  rejilla: "#eceff1",
  rojo: "#c0392b",
  azul: "#2b6cb0",
};
const FUENTE = "Inter, 'Segoe UI', Arial, sans-serif";
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmt = (v: number, d = 1) => new Intl.NumberFormat("es-EC", { maximumFractionDigits: d }).format(v);
const mesCorto = (m: string) => {
  const [a, n] = m.split("-").map(Number);
  return `${MESES[n - 1]} ${String(a).slice(2)}`;
};
const diaCorto = (d: string) => {
  const [, n, dd] = d.split("-").map(Number);
  return `${dd} ${MESES[n - 1]}`;
};
/** Tope del eje Y para 4 divisiones «redondas» (30, 60, 90…), así las marcas no salen como 18 o 53 kg. */
const PASOS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
const redondo = (max: number) => {
  const crudo = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(crudo)));
  const paso = (PASOS.find((n) => n >= crudo / p) ?? 10) * p;
  return paso * 4;
};

// ------------------------------------------------------------------ piezas comunes

function lienzo(ancho: number, alto: number) {
  const cv = document.createElement("canvas");
  cv.width = ancho * 2; // doble resolución para que se vea nítido
  cv.height = alto * 2;
  const ctx = cv.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, ancho, alto);
  return { cv, ctx };
}

const listo = (cv: HTMLCanvasElement, ancho: number, alto: number): ImagenGrafico => ({
  dataUrl: cv.toDataURL("image/png"),
  ancho,
  alto,
});

function encabezado(ctx: CanvasRenderingContext2D, titulo: string, sub: string) {
  ctx.fillStyle = C.texto;
  ctx.font = `700 17px ${FUENTE}`;
  ctx.fillText(titulo, 24, 34);
  ctx.fillStyle = C.gris;
  ctx.font = `400 12.5px ${FUENTE}`;
  ctx.fillText(sub, 24, 54);
}

function pie(ctx: CanvasRenderingContext2D, texto: string, alto: number) {
  ctx.fillStyle = C.gris;
  ctx.font = `italic 400 11.5px ${FUENTE}`;
  ctx.fillText(texto, 24, alto - 14);
}

function ejeY(ctx: CanvasRenderingContext2D, x0: number, x1: number, y0: number, h: number, min: number, max: number, pasos: number, unidad: string) {
  ctx.font = `400 11px ${FUENTE}`;
  ctx.textAlign = "right";
  for (let i = 0; i <= pasos; i++) {
    const v = min + ((max - min) * i) / pasos;
    const y = y0 + h - (h * i) / pasos;
    ctx.strokeStyle = i === 0 ? C.borde : C.rejilla;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.fillStyle = C.gris;
    ctx.fillText(`${fmt(v, Number.isInteger(v) ? 0 : 1)} ${unidad}`, x0 - 8, y + 4);
  }
  ctx.textAlign = "left";
}

function barra(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = C.dato) {
  const r = Math.min(4, w / 2, h);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}

function punteada(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.restore();
}

function etiquetaLinea(ctx: CanvasRenderingContext2D, x: number, y: number, texto: string, color: string, arriba: boolean) {
  ctx.font = `600 11px ${FUENTE}`;
  ctx.fillStyle = color;
  ctx.textAlign = "right";
  ctx.fillText(texto, x, arriba ? y - 6 : y + 15);
  ctx.textAlign = "left";
}

// ------------------------------------------------------------------ 1. peso por planta

/**
 * Peso cosechado por planta (de mayor a menor) con la línea del promedio del lote. Máximo 24 plantas.
 * Con `resaltar`, esa planta va en verde oscuro y las demás en tono suave (siempre aparece, aunque no esté entre las 24).
 */
export function graficoPlantas(
  plantas: PlantaRendimiento[],
  promedio: number | null,
  lote: string,
  { ancho: A = 1000, conTitulo = true, resaltar }: OpcionesGrafico = {},
): ImagenGrafico | null {
  const ordenadas = plantas.filter((p) => p.cosechas > 0).sort((a, b) => b.pesoKg - a.pesoKg);
  const datos = ordenadas.slice(0, 24);
  const elegida = resaltar !== undefined ? ordenadas.find((p) => p.id === resaltar) : undefined;
  if (elegida && !datos.includes(elegida)) datos[datos.length - 1] = elegida;
  if (!datos.length) return null;
  const colorDe = (p: PlantaRendimiento) => (resaltar === undefined ? C.dato : p.id === resaltar ? C.verde : C.datoSuave);

  const arriba = conTitulo ? 80 : 40;
  const H = arriba + 268 + 92;
  const { cv, ctx } = lienzo(A, H);
  if (conTitulo) {
    encabezado(ctx, "Peso cosechado por planta", `${lote} · ${datos.length} plantas con cosechas, de mayor a menor`);
  }

  const x0 = 80;
  const x1 = A - 28;
  const y0 = arriba;
  const h = H - arriba - 92;
  const max = redondo(Math.max(...datos.map((p) => p.pesoKg), promedio ?? 0) * 1.1);
  ejeY(ctx, x0, x1, y0, h, 0, max, 4, "kg");

  const paso = (x1 - x0) / datos.length;
  const w = Math.min(paso * 0.6, 56);
  // Con muchas plantas las etiquetas se acortan para que no se monten entre sí.
  const compacto = paso < 62;
  datos.forEach((p, i) => {
    const bh = (p.pesoKg / max) * h;
    const x = x0 + i * paso + (paso - w) / 2;
    barra(ctx, x, y0 + h - bh, w, bh, colorDe(p));
    const esElegida = p.id === resaltar;
    ctx.textAlign = "center";
    ctx.fillStyle = C.texto;
    ctx.font = `${esElegida ? 800 : 600} ${compacto ? 10.5 : 11.5}px ${FUENTE}`;
    ctx.fillText(compacto ? fmt(p.pesoKg, 0) : `${fmt(p.pesoKg)} kg`, x + w / 2, y0 + h - bh - 7);
    ctx.fillStyle = esElegida ? C.verde : C.gris;
    ctx.font = `${esElegida ? 800 : 400} 11px ${FUENTE}`;
    ctx.fillText(p.codigo.split("-").pop() ?? p.codigo, x + w / 2, y0 + h + 17);
    if (p.vsPromedio !== null) {
      ctx.fillStyle = p.vsPromedio < 0 ? C.rojo : C.verde;
      ctx.font = `600 ${compacto ? 9.5 : 10.5}px ${FUENTE}`;
      const signo = compacto ? (p.vsPromedio > 0 ? "+" : "") : p.vsPromedio > 0 ? "▲ +" : p.vsPromedio < 0 ? "▼ " : "";
      ctx.fillText(compacto ? `${signo}${fmt(p.vsPromedio, 0)}%` : `${signo}${fmt(p.vsPromedio)} %`, x + w / 2, y0 + h + 32);
    }
    ctx.textAlign = "left";
  });

  if (promedio !== null) {
    punteada(ctx, x0, x1, y0 + h - (promedio / max) * h, C.gris);
    // leyenda arriba a la derecha (así no choca con las etiquetas de las barras)
    const ly = arriba - 30;
    punteada(ctx, A - 250, A - 222, ly, C.gris);
    ctx.fillStyle = C.texto;
    ctx.font = `600 12px ${FUENTE}`;
    ctx.fillText(`Promedio del lote: ${fmt(promedio)} kg`, A - 214, ly + 4);
  }
  pie(
    ctx,
    elegida
      ? `En verde oscuro, la planta ${elegida.codigo}. Encima: kg cosechados; debajo: diferencia frente al promedio del lote.`
      : compacto
        ? "Encima de cada barra: kg cosechados. Debajo: diferencia frente al promedio del lote (en rojo, por debajo del promedio)."
        : "Debajo de cada planta: diferencia frente al promedio del lote. ▼ = produce menos que el promedio.",
    H,
  );
  return listo(cv, A, H);
}

// ------------------------------------------------------------------ 1b. comparación de lotes (reporte del terreno)

export interface LoteGrafico {
  codigo: string;
  /** Peso promedio por planta con cosechas (comparable entre lotes de distinto tamaño). */
  promedioPlantaKg: number | null;
  pesoKg: number;
}

/** Promedio por planta de cada lote del terreno, con la línea del promedio del terreno. Máximo 20 lotes. */
export function graficoLotes(
  lotes: LoteGrafico[],
  promedio: number | null,
  terreno: string,
  { ancho: A = 1000, conTitulo = true }: OpcionesGrafico = {},
): ImagenGrafico | null {
  const datos = lotes.slice(0, 20);
  if (!datos.some((l) => l.promedioPlantaKg !== null)) return null;

  const arriba = conTitulo ? 80 : 40;
  const H = arriba + 256 + 80;
  const { cv, ctx } = lienzo(A, H);
  if (conTitulo) encabezado(ctx, "Promedio por planta de cada lote", `${terreno} · peso cosechado por planta con cosechas`);

  const x0 = 80;
  const x1 = A - 28;
  const y0 = arriba;
  const h = H - arriba - 80;
  const max = redondo(Math.max(...datos.map((l) => l.promedioPlantaKg ?? 0), promedio ?? 0, 1) * 1.1);
  ejeY(ctx, x0, x1, y0, h, 0, max, 4, "kg");

  const paso = (x1 - x0) / datos.length;
  const w = Math.min(paso * 0.55, 64);
  datos.forEach((l, i) => {
    const x = x0 + i * paso + (paso - w) / 2;
    ctx.textAlign = "center";
    if (l.promedioPlantaKg !== null && l.promedioPlantaKg > 0) {
      const bh = (l.promedioPlantaKg / max) * h;
      barra(ctx, x, y0 + h - bh, w, bh);
      ctx.fillStyle = C.texto;
      ctx.font = `600 11.5px ${FUENTE}`;
      ctx.fillText(`${fmt(l.promedioPlantaKg)} kg`, x + w / 2, y0 + h - bh - 7);
    } else {
      ctx.fillStyle = C.gris;
      ctx.font = `italic 400 10.5px ${FUENTE}`;
      ctx.fillText("sin cosechas", x + w / 2, y0 + h - 7);
    }
    ctx.fillStyle = C.texto;
    ctx.font = `600 11px ${FUENTE}`;
    ctx.fillText(l.codigo, x + w / 2, y0 + h + 17);
    ctx.fillStyle = C.gris;
    ctx.font = `400 10.5px ${FUENTE}`;
    ctx.fillText(`${fmt(l.pesoKg)} kg en total`, x + w / 2, y0 + h + 32);
    ctx.textAlign = "left";
  });

  if (promedio !== null) {
    punteada(ctx, x0, x1, y0 + h - (promedio / max) * h, C.gris);
    const ly = arriba - 30;
    punteada(ctx, A - 270, A - 242, ly, C.gris);
    ctx.fillStyle = C.texto;
    ctx.font = `600 12px ${FUENTE}`;
    ctx.fillText(`Promedio del terreno: ${fmt(promedio)} kg`, A - 234, ly + 4);
  }
  pie(ctx, "Se compara el promedio por planta porque los lotes no tienen el mismo número de plantas.", H);
  return listo(cv, A, H);
}

// ------------------------------------------------------------------ 2. producción por mes

/** Peso cosechado por mes. `meses` debe traer todos los meses del período (los vacíos con 0). */
export function graficoMeses(
  meses: { mes: string; pesoKg: number }[],
  lote: string,
  periodo: string,
  { ancho: A = 1000, conTitulo = true }: OpcionesGrafico = {},
): ImagenGrafico {
  const arriba = conTitulo ? 80 : 24;
  const H = arriba + 256 + 64;
  const { cv, ctx } = lienzo(A, H);
  if (conTitulo) encabezado(ctx, "Producción por mes", `${lote} · peso cosechado según la fecha de realización (${periodo})`);

  const x0 = 80;
  const x1 = A - 28;
  const y0 = arriba;
  const h = H - arriba - 64;
  const max = redondo(Math.max(...meses.map((m) => m.pesoKg), 1) * 1.1);
  ejeY(ctx, x0, x1, y0, h, 0, max, 4, "kg");

  const paso = (x1 - x0) / meses.length;
  const w = Math.min(paso * 0.6, 48);
  meses.forEach((m, i) => {
    const bh = (m.pesoKg / max) * h;
    const x = x0 + i * paso + (paso - w) / 2;
    ctx.textAlign = "center";
    if (bh > 0) {
      barra(ctx, x, y0 + h - bh, w, bh);
      ctx.fillStyle = C.texto;
      ctx.font = `600 11.5px ${FUENTE}`;
      ctx.fillText(`${fmt(m.pesoKg)} kg`, x + w / 2, y0 + h - bh - 7);
    }
    ctx.fillStyle = C.gris;
    ctx.font = `400 11px ${FUENTE}`;
    ctx.fillText(mesCorto(m.mes), x + w / 2, y0 + h + 17);
    ctx.textAlign = "left";
  });
  pie(ctx, "Los meses sin barra no tuvieron cosechas registradas.", H);
  return listo(cv, A, H);
}

// ------------------------------------------------------------------ 3. sensor diario

/** Variable ambiental por día: promedio (línea), mínima–máxima (franja), umbral de alerta y días fuera de él. */
export function graficoSensor(
  s: Sensor,
  estacion: string,
  { ancho: A = 1000, conTitulo = true }: OpcionesGrafico = {},
): ImagenGrafico | null {
  if (s.porDia.length < 2) return null;
  const u = s.unidad ?? "";
  const arriba = conTitulo ? 80 : 30;
  const H = arriba + 256 + 64;
  const { cv, ctx } = lienzo(A, H);
  if (conTitulo) encabezado(ctx, `${s.nombre} diaria`, `${estacion} · promedio del día y franja entre la mínima y la máxima`);

  const x0 = 80;
  const x1 = A - 28;
  const y0 = arriba;
  const h = H - arriba - 64;
  const umbrales = [s.umbralMin, s.umbralMax].filter((v): v is number => v !== null);
  const vals = s.porDia.flatMap((d) => [d.minimo, d.maximo]).concat(umbrales);
  const min = Math.floor(Math.min(...vals) / 5) * 5 - 5;
  const max = Math.ceil(Math.max(...vals) / 5) * 5 + 5;
  const pasos = (max - min) / 5 <= 8 ? (max - min) / 5 : (max - min) / 10;
  ejeY(ctx, x0, x1, y0, h, min, max, pasos, u);

  const n = s.porDia.length;
  const X = (i: number) => x0 + (i / (n - 1)) * (x1 - x0);
  const Y = (v: number) => y0 + h - ((v - min) / (max - min)) * h;

  // días fuera del umbral (fondo rojo suave)
  const anchoDia = (x1 - x0) / n;
  s.porDia.forEach((d, i) => {
    const fuera = (s.umbralMax !== null && d.maximo > s.umbralMax) || (s.umbralMin !== null && d.minimo < s.umbralMin);
    if (fuera) {
      ctx.fillStyle = C.fuera;
      ctx.fillRect(X(i) - anchoDia / 2, y0, anchoDia, h);
    }
  });

  // franja mínima–máxima
  ctx.fillStyle = C.franja;
  ctx.beginPath();
  s.porDia.forEach((d, i) => (i ? ctx.lineTo(X(i), Y(d.maximo)) : ctx.moveTo(X(i), Y(d.maximo))));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y(s.porDia[i].minimo));
  ctx.closePath();
  ctx.fill();

  // umbral de alerta
  if (s.umbralMax !== null) {
    punteada(ctx, x0, x1, Y(s.umbralMax), C.rojo);
    etiquetaLinea(ctx, x1, Y(s.umbralMax), `Umbral máx. ${fmt(s.umbralMax)} ${u}`, C.rojo, true);
  }
  if (s.umbralMin !== null) {
    punteada(ctx, x0, x1, Y(s.umbralMin), C.azul);
    etiquetaLinea(ctx, x1, Y(s.umbralMin), `Umbral mín. ${fmt(s.umbralMin)} ${u}`, C.azul, false);
  }

  // promedio del día
  ctx.strokeStyle = C.dato;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  s.porDia.forEach((d, i) => (i ? ctx.lineTo(X(i), Y(d.promedio)) : ctx.moveTo(X(i), Y(d.promedio))));
  ctx.stroke();

  // eje X: unas 8 fechas
  ctx.fillStyle = C.gris;
  ctx.font = `400 11px ${FUENTE}`;
  ctx.textAlign = "center";
  const cada = Math.max(1, Math.round(n / 8));
  s.porDia.forEach((d, i) => {
    if (i % cada === 0) ctx.fillText(diaCorto(d.dia), X(i), y0 + h + 17);
  });
  ctx.textAlign = "left";

  pie(
    ctx,
    `Zonas rojas: días fuera del umbral de alerta del sensor (${s.diasFueraDeRango} en el período). Umbral configurado en Monitoreo ambiental.`,
    H,
  );
  return listo(cv, A, H);
}

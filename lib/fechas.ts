/** Fechas en formato AAAA-MM-DD, siempre en la hora de Ecuador. */

export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Hoy en Ecuador (AAAA-MM-DD). */
export const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" });

export const inicioMes = (f: string) => `${f.slice(0, 7)}-01`;

/** Suma meses a una fecha AAAA-MM-01. */
export function sumarMeses(f: string, meses: number) {
  const [a, m] = f.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + meses, 1));
  return d.toISOString().slice(0, 10);
}

/** «20 oct 2026». */
export function fechaCorta(f: string | null | undefined) {
  if (!f) return "—";
  const [a, m, d] = f.split("-").map(Number);
  return `${d} ${MESES_CORTOS[m - 1]} ${a}`;
}

/** «2026-10» → «oct 2026». */
export function mesCorto(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return `${MESES_CORTOS[m - 1]} ${a}`;
}

/** Meses (AAAA-MM) entre dos fechas, ambos incluidos. */
export function mesesEntre(desde: string, hasta: string) {
  const meses: string[] = [];
  let actual = inicioMes(desde);
  const fin = inicioMes(hasta);
  while (actual <= fin && meses.length < 120) {
    meses.push(actual.slice(0, 7));
    actual = sumarMeses(actual, 1);
  }
  return meses;
}

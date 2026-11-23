const entero = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 0 });
const dos = new Intl.NumberFormat("es-EC", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const tres = new Intl.NumberFormat("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

export const num = (v: number | null | undefined) => (v === null || v === undefined ? "—" : entero.format(v));
export const kg = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${dos.format(v)} kg`);
export const kgFruto = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${tres.format(v)} kg`);
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${dos.format(v)} %`);

/** «+6 %» / «−8,7 %» respecto al promedio. */
export const diferencia = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${dos.format(Math.abs(v))} %`;

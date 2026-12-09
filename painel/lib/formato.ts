// Formatação em português do Brasil, sempre no horário de Brasília.
export const FUSO = "America/Sao_Paulo";

export function reais(v: number | string | null | undefined) {
  const n = Number(v ?? 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: n % 1 ? 2 : 0 });
}

export function data(v: string | null | undefined, comHora = false) {
  if (!v) return "";
  const d = new Date(v);
  return d.toLocaleString("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(comHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function hora(v: string | null | undefined) {
  if (!v) return "";
  return new Date(v).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
}

/** "2026-12-09" no horário de Brasília. */
export function diaISO(d: Date = new Date()) {
  return d.toLocaleDateString("en-CA", { timeZone: FUSO });
}

/** Início do dia (Brasília) em ISO, para filtrar no banco. */
export function inicioDoDia(dia: string) {
  return `${dia}T00:00:00-03:00`;
}

export function somarDias(dia: string, n: number) {
  const d = new Date(`${dia}T12:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return diaISO(d);
}

export function haQuantoTempo(v: string) {
  const min = Math.round((Date.now() - new Date(v).getTime()) / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} dias`;
}

/** Para campos <input type="datetime-local"> no horário de Brasília. */
export function paraCampoDataHora(v: string | null | undefined) {
  if (!v) return "";
  const d = new Date(v);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

/** Valor de <input type="datetime-local"> (Brasília) para ISO. */
export function deCampoDataHora(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return `${s}:00-03:00`;
}

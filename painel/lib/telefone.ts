/** Converte o que a Carolle digitar ("11 91234-5678") para o formato +5511912345678. */
export function paraE164(txt: string | null | undefined): string | null {
  const s = String(txt ?? "").trim();
  if (!s) return null;
  const d = s.replace(/\D/g, "");
  if (s.startsWith("+")) return d.length >= 8 ? `+${d}` : null;
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return `+${d}`;
  if (d.length === 10 || d.length === 11) return `+55${d}`;
  return null;
}

/** +5511912345678 -> (11) 91234-5678 */
export function telefoneBonito(e164: string | null | undefined) {
  if (!e164) return "";
  const m = e164.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

export function linkWhatsApp(e164: string | null | undefined) {
  return e164 ? `https://wa.me/${e164.replace("+", "")}` : null;
}

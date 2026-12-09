import { supabaseServidor } from "@/lib/supabase/server";
import { diaISO } from "@/lib/formato";

export async function lerConfig<T = unknown>(chave: string): Promise<T | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("configuracoes").select("valor").eq("chave", chave).maybeSingle();
  return (data?.valor as T) ?? null;
}

/** Faturamento (soma dos pagamentos) entre duas datas ISO. */
export async function faturamento(de: string, ate: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("pagamentos").select("valor").gte("data_hora", de).lt("data_hora", ate).eq("status", "confirmado");
  return (data ?? []).reduce((s, p) => s + Number(p.valor), 0);
}

export function mesAtual() {
  return diaISO().slice(0, 7); // "2026-12"
}

export function limitesDoMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const prox = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  return { de: `${mes}-01T00:00:00-03:00`, ate: `${prox}-01T00:00:00-03:00` };
}

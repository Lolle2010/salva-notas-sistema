"use server";
import { revalidatePath } from "next/cache";
import { supabaseServidor } from "@/lib/supabase/server";

const CANAIS = ["instagram", "tiktok", "whatsapp", "threads", "outro"];
const STATUS = ["novo", "abordado", "respondeu", "orcamento", "fechou", "perdido"];

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
function canal(v: string) {
  const s = semAcento(v);
  if (s.includes("insta")) return "instagram";
  if (s.includes("tik")) return "tiktok";
  if (s.includes("whats") || s.includes("zap")) return "whatsapp";
  if (s.includes("thread")) return "threads";
  return CANAIS.includes(s) ? s : "outro";
}
function status(v: string) {
  const s = semAcento(v).replace(/\s+/g, "_");
  if (STATUS.includes(s)) return s;
  if (s.startsWith("respond")) return "respondeu";
  if (s.startsWith("fech") || s.startsWith("vend")) return "fechou";
  if (s.startsWith("orc")) return "orcamento";
  if (s.startsWith("perd") || s.startsWith("sem_int")) return "perdido";
  if (s.startsWith("novo") || s === "") return "novo";
  return "abordado";
}

export type LinhaCsv = Record<string, string>;

/** Importa as linhas da planilha do Muse sem duplicar (mesmo @ na mesma rede). */
export async function importarLeads(linhas: LinhaCsv[]) {
  const supabase = await supabaseServidor();
  const registros = linhas
    .map((l) => {
      const lead = (l.lead ?? "").trim();
      if (!lead) return null;
      return {
        lead,
        canal: canal(l.canal ?? ""),
        prioridade: l.prioridade || null,
        data_banca: l.data_banca || null,
        sinal: l.sinal || null,
        evidencia: l.evidencia || null,
        angulo_abordagem: l.angulo_abordagem || null,
        status: status(l.status ?? ""),
        proximo_passo: l.proximo_passo || null,
      };
    })
    .filter(Boolean) as Record<string, string | null>[];
  // tira repetidos dentro da própria planilha
  const unicos = [...new Map(registros.map((r) => [`${r.canal}|${r.lead!.toLowerCase()}`, r])).values()];
  const { data: existentes } = await supabase.from("leads").select("canal, lead");
  const ja = new Set((existentes ?? []).map((e) => `${e.canal}|${e.lead.toLowerCase()}`));
  const novos = unicos.filter((r) => !ja.has(`${r.canal}|${r.lead!.toLowerCase()}`));
  if (novos.length) {
    const { error } = await supabase.from("leads").insert(novos);
    if (error) return { erro: "Não deu para importar. Confira se a planilha tem a coluna do @ (lead)." };
  }
  revalidatePath("/leads");
  return { novos: novos.length, repetidos: unicos.length - novos.length };
}

export async function mudarStatusLead(id: string, f: FormData) {
  const supabase = await supabaseServidor();
  const s = String(f.get("status"));
  await supabase.from("leads").update({
    status: s,
    fechou: s === "fechou",
    ...(s === "respondeu" ? { respondeu_em: new Date().toISOString() } : {}),
  }).eq("id", id);
  revalidatePath("/leads");
}

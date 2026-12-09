"use server";
import { revalidatePath } from "next/cache";
import { supabaseServidor } from "@/lib/supabase/server";

type R = { erro?: string } | undefined;
const n = (f: FormData, k: string) => Number(String(f.get(k) ?? "").replace(",", ".")) || 0;
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function gravar(chave: string, valor: unknown) {
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("configuracoes").update({ valor }).eq("chave", chave);
  revalidatePath("/configuracoes");
  revalidatePath("/");
  return error ? { erro: "Não deu para salvar. Tente de novo." } : {};
}

async function ler(chave: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("configuracoes").select("valor").eq("chave", chave).maybeSingle();
  return (data?.valor ?? {}) as Record<string, unknown>;
}

export async function salvarGeral(_: R, f: FormData): Promise<R> {
  const metas = await ler("meta_mensal");
  metas[s(f, "mes")] = n(f, "meta");
  const r1 = await gravar("meta_mensal", metas);
  const r2 = await gravar("nivel_autonomia_agente", Number(s(f, "nivel") || 1));
  const r3 = await gravar("horario_silencio_agente", { inicio: s(f, "silencio_inicio"), fim: s(f, "silencio_fim") });
  return r1.erro ? r1 : r2.erro ? r2 : r3;
}

export async function salvarPrecos(_: R, f: FormData): Promise<R> {
  const r = [
    await gravar("preco_correcao_formatacao_ia", { ate_50_paginas: n(f, "corr_ate50"), acima_50_paginas: n(f, "corr_acima50") }),
    await gravar("preco_pre_banca", { valor: n(f, "prebanca_valor"), entregar_dias_antes_da_banca: n(f, "prebanca_dias") }),
    await gravar("taxa_urgencia", { minimo_pct: n(f, "urg_min"), maximo_pct: n(f, "urg_max"), so_quando_cliente_pedir: true }),
    await gravar("desconto_pix_maximo_pct", n(f, "desc_pix")),
    await gravar("banco_pix_padrao", s(f, "banco_pix") || "PagBank"),
  ];
  const atual = await ler("preco_horas_complementares");
  const faixas = [0, 1, 2, 3].map((i) => ({
    ...(i > 0 ? { de_horas: n(f, `hc_de_${i}`) } : {}),
    ate_horas: n(f, `hc_ate_${i}`),
    valor: n(f, `hc_valor_${i}`),
  })).filter((x) => x.ate_horas && x.valor);
  r.push(await gravar("preco_horas_complementares", { ...atual, faixas, prazo_dias_uteis: n(f, "hc_prazo"), credito_parcelas_max: n(f, "hc_parcelas") }));
  r.push(await gravar("servicos_nao_aceitos", { servicos: ["estagio"], resposta: s(f, "resposta_estagio") }));
  return r.find((x) => x.erro) ?? {};
}

export async function salvarRecursos(_: R, f: FormData): Promise<R> {
  const atual = await ler("recursos_ligados");
  const novo = Object.fromEntries(Object.keys(atual).map((k) => [k, f.get(k) === "on"]));
  return gravar("recursos_ligados", novo);
}

export async function salvarModelo(id: string | null, _: R, f: FormData): Promise<R> {
  const supabase = await supabaseServidor();
  let atalho = s(f, "atalho").toLowerCase().replace(/\s+/g, "");
  if (!atalho.startsWith("/")) atalho = "/" + atalho;
  const texto = s(f, "texto");
  if (!texto) {
    if (id) await supabase.from("modelos_mensagem").delete().eq("id", id);
    revalidatePath("/configuracoes");
    return {};
  }
  const variaveis = [...new Set([...texto.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  const dados = { atalho, texto, uso: s(f, "uso") || "outro", variaveis };
  const { error } = id ? await supabase.from("modelos_mensagem").update(dados).eq("id", id) : await supabase.from("modelos_mensagem").insert(dados);
  revalidatePath("/configuracoes");
  if (error) return { erro: error.message.includes("atalho") ? "O atalho precisa ser só letras, números e _ (ex.: /tcc20pgs) e não pode repetir." : "Não deu para salvar." };
  return {};
}

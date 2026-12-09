import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Numero, Secao, Titulo } from "@/components/ui";
import { diaISO, hora, inicioDoDia, reais, somarDias } from "@/lib/formato";
import { faturamento, lerConfig, limitesDoMes, mesAtual } from "@/lib/dados";

export const dynamic = "force-dynamic";

type Cli = { id: string; nome: string } | null;
type Ref = { clientes?: Cli; tipo_descricao?: string | null } | null;

export default async function Relatorio({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const dia = (await searchParams).dia ?? diaISO();
  const de = inicioDoDia(dia);
  const ate = inicioDoDia(somarDias(dia, 1));
  const amanhaFim = inicioDoDia(somarDias(dia, 2));
  const supabase = await supabaseServidor();
  const mes = mesAtual();
  const lim = limitesDoMes(mes);

  const [novos, pags, entregues, amanha, pend, aReceber, fatMes, metas] = await Promise.all([
    supabase.from("trabalhos").select("id, tipo_descricao, clientes(id, nome)").gte("criado_em", de).lt("criado_em", ate),
    supabase.from("pagamentos").select("valor, parte, trabalhos(tipo_descricao, clientes(id, nome))").gte("data_hora", de).lt("data_hora", ate),
    supabase.from("entregas").select("descricao, trabalhos(clientes(id, nome))").gte("entregue_em", de).lt("entregue_em", ate),
    supabase.from("entregas").select("descricao, prazo, trabalhos(clientes(id, nome))").gte("prazo", ate).lt("prazo", amanhaFim).neq("status", "entregue").order("prazo"),
    supabase.from("pendencias_carolle").select("assunto, clientes(id, nome)").eq("resolvida", false),
    supabase.from("trabalhos_resumo").select("cliente_id, cliente_nome, valor_falta, status").gt("valor_falta", 0).in("status", ["entregue", "aguardando_pagamento", "concluido"]),
    faturamento(lim.de, lim.ate),
    lerConfig<Record<string, number>>("meta_mensal"),
  ]);

  const totalDia = (pags.data ?? []).reduce((s, p) => s + Number(p.valor), 0);
  const meta = Number(metas?.[mes] ?? 0);
  const totalReceber = (aReceber.data ?? []).reduce((s, t) => s + Number(t.valor_falta), 0);

  // Sugestão prática para amanhã, a partir dos números do dia.
  const sugestoes: string[] = [];
  if ((aReceber.data ?? []).length) sugestoes.push(`Cobrar com carinho quem já recebeu e ainda não pagou o restante: ${(aReceber.data ?? []).slice(0, 3).map((t) => t.cliente_nome).join(", ")}${(aReceber.data ?? []).length > 3 ? " e outros" : ""} (${reais(totalReceber)} no total).`);
  if ((amanha.data ?? []).length) sugestoes.push(`Amanhã tem ${(amanha.data ?? []).length} entrega(s). Deixar os arquivos prontos e aprovados cedo.`);
  if (meta && fatMes < meta) {
    const ultimoDia = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
    const faltamDias = Math.max(1, ultimoDia - Number(dia.slice(8, 10)));
    sugestoes.push(`Faltam ${reais(meta - fatMes)} para a meta do mês. Dá uns ${reais((meta - fatMes) / faltamDias)} por dia nos ${faltamDias} dias que restam. Um bom caminho é oferecer o Pré-Banca para quem tem banca chegando.`);
  }
  if ((pend.data ?? []).length) sugestoes.push(`Resolver as ${(pend.data ?? []).length} pendência(s) que só você pode resolver.`);
  if (!sugestoes.length) sugestoes.push("Dia tranquilo amanhã. Bom momento para prospectar e responder leads do Muse.");

  return (
    <>
      <Titulo>Relatório do dia</Titulo>
      <form className="mb-4 flex gap-2"><input type="date" name="dia" defaultValue={dia} className="campo w-auto" /><button className="botao-claro">Ver</button></form>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Numero rotulo="Faturado no dia" valor={reais(totalDia)} />
        <Numero rotulo="Trabalhos novos" valor={(novos.data ?? []).length} />
        <Numero rotulo="Entregas feitas" valor={(entregues.data ?? []).length} />
        <Numero rotulo="Faturado no mês" valor={reais(fatMes)} detalhe={meta ? `Meta ${reais(meta)}` : undefined} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Secao titulo="Sugestão para amanhã"><ul className="list-disc space-y-1 pl-5 text-sm">{sugestoes.map((s, i) => <li key={i}>{s}</li>)}</ul></Secao>
        <Secao titulo="O que entrou" vazio="Nenhum trabalho novo neste dia.">
          {(novos.data ?? []).map((t) => { const c = (t.clientes as unknown as Cli); return <Link key={t.id} href={`/clientes/${c?.id}`} className="block py-1 text-sm"><b>{c?.nome}</b> · {t.tipo_descricao}</Link>; })}
        </Secao>
        <Secao titulo="Pagamentos do dia" vazio="Nenhum pagamento neste dia.">
          {(pags.data ?? []).map((p, i) => { const t = p.trabalhos as unknown as Ref; return <p key={i} className="py-1 text-sm"><b>{reais(p.valor)}</b> · {t?.clientes?.nome}</p>; })}
        </Secao>
        <Secao titulo="Entregas de amanhã" vazio="Nenhuma entrega amanhã.">
          {(amanha.data ?? []).map((e, i) => { const t = e.trabalhos as unknown as Ref; return <p key={i} className="py-1 text-sm"><b>{hora(e.prazo)}</b> · {t?.clientes?.nome} · {e.descricao}</p>; })}
        </Secao>
        <Secao titulo="Quem precisa de você" vazio="Ninguém esperando por você.">
          {(pend.data ?? []).map((p, i) => <p key={i} className="py-1 text-sm">{p.assunto}{(p.clientes as unknown as Cli)?.nome ? ` · ${(p.clientes as unknown as Cli)!.nome}` : ""}</p>)}
        </Secao>
      </div>
      <p className="mt-4 text-xs text-stone-500">A partir da Fase 3, este relatório também chega no seu WhatsApp pessoal todo dia às 22h, com um parecer escrito pelo agente.</p>
    </>
  );
}

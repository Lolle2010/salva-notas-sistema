import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Barra, LinhaLink, Secao, Selo, SeloStatus, Titulo } from "@/components/ui";
import { data, diaISO, haQuantoTempo, hora, inicioDoDia, reais, somarDias } from "@/lib/formato";
import { ETAPA_PRONTO } from "@/lib/rotulos";
import { faturamento, lerConfig, limitesDoMes, mesAtual } from "@/lib/dados";
import { marcarEntregaFeita, mudarRascunho, resolverPendencia } from "./acoes";

export const dynamic = "force-dynamic";

type ClienteRef = { id: string; nome: string } | null;
type TrabalhoRef = { id: string; tipo_descricao: string | null; clientes: ClienteRef } | null;

export default async function Hoje() {
  const supabase = await supabaseServidor();
  const hoje = diaISO();
  const depoisDeAmanha = somarDias(hoje, 2);
  const mes = mesAtual();
  const { de, ate } = limitesDoMes(mes);

  const [entregas, atrasadas, prontos, esperando, rascunhos, pendencias, aReceber, faturado, metas] = await Promise.all([
    supabase.from("entregas").select("id, descricao, prazo, status, trabalhos(id, tipo_descricao, clientes(id, nome))")
      .gte("prazo", inicioDoDia(hoje)).lt("prazo", inicioDoDia(depoisDeAmanha)).neq("status", "entregue").order("prazo"),
    supabase.from("entregas").select("id, descricao, prazo, trabalhos(id, tipo_descricao, clientes(id, nome))")
      .lt("prazo", inicioDoDia(hoje)).in("status", ["agendada", "pronta", "atrasada"]).order("prazo"),
    supabase.from("arquivos").select("id, nome_arquivo, etapa_pronto, agendado_para, trabalhos(id, clientes(id, nome))")
      .eq("grupo", "pronto").order("criado_em"),
    supabase.from("mensagens").select("id, telefone, conteudo, criado_em, cliente_id, clientes(id, nome)")
      .eq("direcao", "entrada").eq("respondida", false).order("criado_em"),
    supabase.from("rascunhos").select("id, texto, motivo, criado_em, telefone, clientes(id, nome)").eq("status", "pendente").order("criado_em"),
    supabase.from("pendencias_carolle").select("id, assunto, detalhe, prioridade, clientes(id, nome)").eq("resolvida", false).order("criado_em"),
    supabase.from("trabalhos_resumo").select("id, cliente_id, cliente_nome, tipo_descricao, status, valor_falta")
      .gt("valor_falta", 0).in("status", ["pronto", "entregue", "aguardando_pagamento", "correcao", "concluido"]).order("valor_falta", { ascending: false }),
    faturamento(de, ate),
    lerConfig<Record<string, number>>("meta_mensal"),
  ]);

  const meta = Number(metas?.[mes] ?? 0);
  const falta = Math.max(meta - faturado, 0);
  const totalAReceber = (aReceber.data ?? []).reduce((s, t) => s + Number(t.valor_falta), 0);

  // Esperando resposta: agrupa por conversa e mostra a mensagem mais antiga sem resposta.
  const conversas = new Map<string, { nome: string; id: string | null; desde: string; ultima: string | null }>();
  for (const m of esperando.data ?? []) {
    const cli = m.clientes as unknown as ClienteRef;
    if (!conversas.has(m.telefone)) conversas.set(m.telefone, { nome: cli?.nome ?? m.telefone, id: cli?.id ?? null, desde: m.criado_em, ultima: m.conteudo });
    else conversas.get(m.telefone)!.ultima = m.conteudo;
  }

  return (
    <>
      <Titulo>
        Hoje
        <span className="ml-2 align-middle text-base font-normal text-stone-500">
          {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" })}
        </span>
      </Titulo>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="cartao md:col-span-2">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">Faturamento do mês</h2>
            <span className="text-sm text-stone-500">Meta {reais(meta)}</span>
          </div>
          <p className="text-3xl font-bold">{reais(faturado)}</p>
          <div className="my-3"><Barra pct={meta ? (faturado / meta) * 100 : 0} /></div>
          <p className="text-sm font-medium text-marca-escura">
            {meta === 0 ? "Defina a meta do mês em Configurações." : falta > 0 ? `Faltam ${reais(falta)} para a meta. Bora!` : "Meta batida! Parabéns 🎉"}
          </p>
        </section>

        <Secao titulo="Entregas de hoje e amanhã" vazio="Nenhuma entrega marcada para hoje ou amanhã.">
          {(entregas.data ?? []).map((e) => {
            const t = e.trabalhos as unknown as TrabalhoRef;
            const ehHoje = e.prazo.slice(0, 10) <= hoje && new Date(e.prazo) < new Date(inicioDoDia(somarDias(hoje, 1)));
            return (
              <div key={e.id} className="flex items-start justify-between gap-3 border-b border-stone-100 py-2.5 last:border-0">
                <Link href={`/clientes/${t?.clientes?.id}`} className="min-w-0">
                  <p className="font-medium">{t?.clientes?.nome}</p>
                  <p className="truncate text-sm text-stone-600">{e.descricao}</p>
                  <p className="text-sm text-stone-500">{ehHoje ? "Hoje" : "Amanhã"} às {hora(e.prazo)}</p>
                </Link>
                <form action={marcarEntregaFeita.bind(null, e.id)}>
                  <button className="botao-claro px-3 py-1.5 text-xs">Entregue</button>
                </form>
              </div>
            );
          })}
        </Secao>

        <Secao titulo="Entregas atrasadas" vazio="Nenhuma entrega atrasada. 👏">
          {(atrasadas.data ?? []).map((e) => {
            const t = e.trabalhos as unknown as TrabalhoRef;
            return (
              <div key={e.id} className="flex items-start justify-between gap-3 border-b border-stone-100 py-2.5 last:border-0">
                <Link href={`/clientes/${t?.clientes?.id}`} className="min-w-0">
                  <p className="font-medium">{t?.clientes?.nome}</p>
                  <p className="truncate text-sm text-stone-600">{e.descricao}</p>
                  <p className="text-sm text-rose-700">Prazo era {data(e.prazo)}</p>
                </Link>
                <form action={marcarEntregaFeita.bind(null, e.id)}>
                  <button className="botao-claro px-3 py-1.5 text-xs">Entregue</button>
                </form>
              </div>
            );
          })}
        </Secao>

        <Secao titulo="Prontos pra entregar" vazio="Nenhum arquivo pronto esperando envio.">
          {(prontos.data ?? []).map((a) => {
            const t = a.trabalhos as unknown as TrabalhoRef;
            return (
              <LinhaLink key={a.id} href={`/clientes/${t?.clientes?.id}?aba=arquivos`}>
                <div className="min-w-0">
                  <p className="font-medium">{t?.clientes?.nome}</p>
                  <p className="truncate text-sm text-stone-600">{a.nome_arquivo}</p>
                </div>
                <Selo cor={a.etapa_pronto === "agendado" ? "bg-sky-100 text-sky-800" : a.etapa_pronto === "aprovado" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                  {a.etapa_pronto === "agendado" ? `Agendado ${data(a.agendado_para, true)}` : ETAPA_PRONTO[a.etapa_pronto ?? "aguardando_aprovacao"]}
                </Selo>
              </LinhaLink>
            );
          })}
        </Secao>

        <Secao titulo="Esperando resposta" vazio="Ninguém esperando resposta. (As mensagens do WhatsApp chegam aqui a partir da Fase 2.)">
          {[...conversas.entries()].map(([tel, c]) => (
            <LinhaLink key={tel} href={c.id ? `/clientes/${c.id}?aba=conversa` : "#"}>
              <div className="min-w-0">
                <p className="font-medium">{c.nome}</p>
                <p className="truncate text-sm text-stone-600">{c.ultima}</p>
              </div>
              <Selo cor="bg-amber-100 text-amber-800">há {haQuantoTempo(c.desde)}</Selo>
            </LinhaLink>
          ))}
        </Secao>

        <Secao titulo="Rascunhos do agente" vazio="Nenhum rascunho para aprovar. (O agente começa na Fase 2.)">
          {(rascunhos.data ?? []).map((r) => {
            const cli = r.clientes as unknown as ClienteRef;
            return (
              <div key={r.id} className="border-b border-stone-100 py-3 last:border-0">
                <p className="font-medium">{cli?.nome ?? r.telefone}</p>
                {r.motivo && <p className="text-xs text-stone-500">{r.motivo}</p>}
                <p className="mt-1 whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm">{r.texto}</p>
                <div className="mt-2 flex gap-2">
                  <form action={mudarRascunho.bind(null, r.id, "aprovado", undefined)}><button className="botao px-3 py-1.5 text-xs">Aprovar</button></form>
                  <Link href={`/clientes/${cli?.id}?aba=conversa&rascunho=${r.id}`} className="botao-claro px-3 py-1.5 text-xs">Editar</Link>
                  <form action={mudarRascunho.bind(null, r.id, "descartado", undefined)}><button className="botao-claro px-3 py-1.5 text-xs">Descartar</button></form>
                </div>
              </div>
            );
          })}
        </Secao>

        <Secao titulo="Somente Carolle" vazio="Nada que dependa só de você agora.">
          {(pendencias.data ?? []).map((p) => {
            const cli = p.clientes as unknown as ClienteRef;
            return (
              <div key={p.id} className="flex items-start justify-between gap-3 border-b border-stone-100 py-2.5 last:border-0">
                <div className="min-w-0">
                  <p className="font-medium">{p.assunto}</p>
                  {cli && <Link href={`/clientes/${cli.id}`} className="text-sm text-marca">{cli.nome}</Link>}
                  {p.detalhe && <p className="text-sm text-stone-600">{p.detalhe}</p>}
                </div>
                <form action={resolverPendencia.bind(null, p.id)}>
                  <button className="botao-claro px-3 py-1.5 text-xs">Resolvido</button>
                </form>
              </div>
            );
          })}
        </Secao>

        <Secao titulo="Pagamentos pendentes" extra={totalAReceber > 0 ? <span className="text-sm font-semibold">{reais(totalAReceber)} a receber</span> : null} vazio="Todo mundo em dia. 💜">
          {(aReceber.data ?? []).map((t) => (
            <LinhaLink key={t.id} href={`/clientes/${t.cliente_id}?aba=pagamentos`}>
              <div className="min-w-0">
                <p className="font-medium">{t.cliente_nome}</p>
                <p className="truncate text-sm text-stone-600">{t.tipo_descricao}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{reais(t.valor_falta)}</p>
                <SeloStatus status={t.status} />
              </div>
            </LinhaLink>
          ))}
        </Secao>
      </div>
    </>
  );
}

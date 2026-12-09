import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";
import { Secao, Selo, SeloStatus } from "@/components/ui";
import { CamposCliente, CamposTrabalho } from "@/components/campos";
import { Formulario } from "@/components/Formulario";
import { Cpf } from "@/components/Cpf";
import { AbrirArquivo, EnviarArquivos } from "@/components/Arquivos";
import { data, paraCampoDataHora, reais } from "@/lib/formato";
import { CATEGORIA_NOTA, ETAPA_PRONTO, EVENTO, FORMA, GRUPO_ARQUIVO, ORIGEM, PARTE, TIPO, opcoes } from "@/lib/rotulos";
import { linkWhatsApp, telefoneBonito } from "@/lib/telefone";
import {
  adicionarEntrega, adicionarNota, adicionarPagamento, apagarArquivo, apagarPagamento, criarTrabalho, editarNota,
  mudarEntrega, mudarEtapaArquivo, salvarCliente, salvarTrabalho,
} from "../acoes";

export const dynamic = "force-dynamic";

const ABAS = [
  { id: "resumo", rotulo: "Resumo" },
  { id: "notas", rotulo: "Pedidos e notas" },
  { id: "arquivos", rotulo: "Arquivos" },
  { id: "historico", rotulo: "Histórico" },
  { id: "pagamentos", rotulo: "Pagamentos" },
  { id: "conversa", rotulo: "Conversa" },
];

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string; trabalho?: string; editar?: string }> };

export default async function Ficha({ params, searchParams }: P) {
  const { id } = await params;
  const { aba = "resumo", trabalho: trabalhoSel, editar } = await searchParams;
  const supabase = await supabaseServidor();

  const [{ data: c }, { data: trabalhos }, { data: cpf }] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", id).maybeSingle(),
    supabase.from("trabalhos_resumo").select("*").eq("cliente_id", id).order("criado_em", { ascending: false }),
    supabase.from("clientes_cpf_mascarado").select("cpf_mascarado").eq("cliente_id", id).maybeSingle(),
  ]);
  if (!c) notFound();

  const t = (trabalhos ?? []).find((x) => x.id === trabalhoSel) ?? trabalhos?.[0] ?? null;
  const url = (extra: Record<string, string>) => `/clientes/${id}?${new URLSearchParams({ aba, ...(t ? { trabalho: t.id } : {}), ...extra })}`;

  return (
    <>
      <div className="mb-4">
        <Link href="/clientes" className="text-sm text-stone-500">← Clientes</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{c.nome}</h1>
          {c.ja_foi_cliente && <Selo cor="bg-marca-clara text-marca-escura">Já foi cliente</Selo>}
          {c.origem && <Selo>{ORIGEM[c.origem]}</Selo>}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
          {c.whatsapp && <a href={linkWhatsApp(c.whatsapp)!} target="_blank" className="text-marca">{telefoneBonito(c.whatsapp)}</a>}
          {c.curso && <span>{c.curso}</span>}
          {c.faculdade && <span>{c.faculdade}</span>}
        </div>
      </div>

      {(trabalhos?.length ?? 0) > 1 && (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {trabalhos!.map((x) => (
            <Link key={x.id} href={`/clientes/${id}?aba=${aba}&trabalho=${x.id}`}
              className={`shrink-0 rounded-xl border px-3 py-2 text-left text-sm ${x.id === t?.id ? "border-marca bg-marca-clara" : "border-stone-200 bg-white"}`}>
              <p className="max-w-52 truncate font-medium">{x.tipo_descricao ?? TIPO[x.tipo]}</p>
              <p className="text-xs text-stone-500">{data(x.criado_em)}</p>
            </Link>
          ))}
        </div>
      )}

      <nav className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-stone-200 px-4 md:mx-0 md:px-0">
        {ABAS.map((a) => (
          <Link key={a.id} href={`/clientes/${id}?aba=${a.id}${t ? `&trabalho=${t.id}` : ""}`}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${aba === a.id ? "border-marca text-marca" : "border-transparent text-stone-500"}`}>
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === "resumo" && <AbaResumo c={c} t={t} cpf={cpf?.cpf_mascarado ?? null} editar={editar} url={url} />}
      {aba === "notas" && (t ? <AbaNotas clienteId={id} trabalhoId={t.id} /> : <SemTrabalho id={id} />)}
      {aba === "arquivos" && (t ? <AbaArquivos clienteId={id} trabalhoId={t.id} /> : <SemTrabalho id={id} />)}
      {aba === "historico" && <AbaHistorico clienteId={id} />}
      {aba === "pagamentos" && (t ? <AbaPagamentos clienteId={id} t={t} /> : <SemTrabalho id={id} />)}
      {aba === "conversa" && (
        <Secao titulo="Conversa do WhatsApp">
          <p className="text-sm text-stone-600">
            A conversa do WhatsApp aparece aqui a partir da Fase 2, quando ligarmos o WhatsApp oficial. Por enquanto, use o botão abaixo para abrir a conversa no seu celular.
          </p>
          {c.whatsapp && <a href={linkWhatsApp(c.whatsapp)!} target="_blank" className="botao mt-3">Abrir no WhatsApp</a>}
        </Secao>
      )}
    </>
  );
}

function SemTrabalho({ id }: { id: string }) {
  return (
    <Secao titulo="Nenhum trabalho ainda">
      <p className="mb-3 text-sm text-stone-600">Cadastre o primeiro trabalho deste cliente na aba Resumo.</p>
      <Link href={`/clientes/${id}?aba=resumo&editar=novo`} className="botao">+ Novo trabalho</Link>
    </Secao>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Linha = Record<string, any>;

async function AbaResumo({ c, t, cpf, editar, url }: { c: Linha; t: Linha | null; cpf: string | null; editar?: string; url: (e: Record<string, string>) => string }) {
  const supabase = await supabaseServidor();
  const { data: entregas } = t ? await supabase.from("entregas").select("*").eq("trabalho_id", t.id).order("prazo") : { data: [] };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {t && editar !== "novo" && (
        <section className="cartao md:col-span-2">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm text-stone-500">{TIPO[t.tipo]}</p>
              <h2 className="text-lg font-semibold">{t.tipo_descricao ?? TIPO[t.tipo]}</h2>
              {t.titulo_tema && <p className="text-sm text-stone-600">{t.titulo_tema}</p>}
            </div>
            <SeloStatus status={t.status} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Info rotulo="Valor" valor={reais(t.valor_total)} />
            <Info rotulo="Pago" valor={reais(t.valor_pago)} />
            <Info rotulo="Falta pagar" valor={<span className={Number(t.valor_falta) > 0 ? "text-amber-700" : "text-emerald-700"}>{reais(t.valor_falta)}</span>} />
            <Info rotulo="Páginas" valor={t.paginas ?? "–"} />
            <Info rotulo="Prazo" valor={t.prazo_entrega ? data(t.prazo_entrega, true) : "–"} />
            <Info rotulo="Banca" valor={t.data_banca ? data(t.data_banca, true) : "–"} />
            <Info rotulo="Norma" valor={t.norma ?? "–"} />
            <Info rotulo="Correções grátis" valor={t.correcoes_gratuitas ? "Sim" : "Não"} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={url({ editar: "trabalho" })} className="botao-claro">Editar trabalho</Link>
            <Link href={url({ editar: "novo" })} className="botao-claro">+ Novo trabalho</Link>
          </div>
        </section>
      )}

      {(editar === "trabalho" && t) && (
        <section className="cartao md:col-span-2">
          <h2 className="mb-3 font-semibold">Editar trabalho</h2>
          <Formulario acao={salvarTrabalho.bind(null, t.id, c.id)}><CamposTrabalho t={t} mostrarCorrecao /></Formulario>
        </section>
      )}
      {(editar === "novo" || !t) && (
        <section className="cartao md:col-span-2">
          <h2 className="mb-3 font-semibold">Novo trabalho</h2>
          <Formulario acao={criarTrabalho.bind(null, c.id)} botao="Criar trabalho"><CamposTrabalho /></Formulario>
        </section>
      )}

      {t && (
        <Secao titulo="Entregas">
          <div className="space-y-2">
            {(entregas ?? []).map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-2 border-b border-stone-100 pb-2 text-sm last:border-0">
                <div>
                  <p>{e.descricao}</p>
                  <p className="text-stone-500">{data(e.prazo, true)}{e.entregue_em ? ` · entregue ${data(e.entregue_em)}` : ""}</p>
                </div>
                {e.status === "entregue" ? <Selo cor="bg-green-100 text-green-800">Entregue</Selo> : (
                  <form action={mudarEntrega.bind(null, e.id, c.id, "entregue")}><button className="botao-claro px-2 py-1 text-xs">Marcar entregue</button></form>
                )}
              </div>
            ))}
          </div>
          <form action={adicionarEntrega.bind(null, t.id, c.id)} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <input name="descricao" placeholder="O que vai ser entregue" className="campo" />
            <input name="prazo" type="datetime-local" required className="campo" />
            <button className="botao-claro">Agendar</button>
          </form>
        </Secao>
      )}

      <Secao titulo="CPF">
        <Cpf clienteId={c.id} mascarado={cpf} />
        <p className="mt-2 text-xs text-stone-500">Usado para autenticar certificados. Fica guardado protegido.</p>
      </Secao>

      <section className="cartao md:col-span-2">
        <h2 className="mb-3 font-semibold">Dados do cliente</h2>
        <Formulario acao={salvarCliente.bind(null, c.id)}><CamposCliente c={c} /></Formulario>
      </section>
    </div>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <p className="text-xs text-stone-500">{rotulo}</p>
      <p className="font-semibold">{valor}</p>
    </div>
  );
}

async function AbaNotas({ clienteId, trabalhoId }: { clienteId: string; trabalhoId: string }) {
  const supabase = await supabaseServidor();
  const { data: notas } = await supabase.from("notas").select("*").eq("trabalho_id", trabalhoId).order("criado_em", { ascending: false });
  return (
    <div className="space-y-4">
      <section className="cartao">
        <h2 className="mb-3 font-semibold">Nova nota</h2>
        <form action={adicionarNota.bind(null, trabalhoId, clienteId)} className="space-y-2">
          <select name="categoria" className="campo sm:w-72" defaultValue="pedido_do_cliente">
            {opcoes(CATEGORIA_NOTA).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
          </select>
          <textarea name="texto" rows={3} required placeholder="Ex.: a orientadora pediu para trocar o título e incluir 2 autores na revisão" className="campo" />
          <button className="botao">Adicionar nota</button>
        </form>
      </section>
      {(notas ?? []).map((n) => (
        <details key={n.id} className="cartao">
          <summary className="cursor-pointer list-none">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <Selo cor="bg-marca-clara text-marca-escura">{CATEGORIA_NOTA[n.categoria]}</Selo>
              <span>{data(n.criado_em)}</span>
              <span>{n.origem === "agente" ? "pelo agente" : n.origem === "importacao" ? "do app antigo" : "por você"}</span>
              <span className="ml-auto text-marca">Editar</span>
            </div>
            <p className="whitespace-pre-wrap text-sm">{n.texto}</p>
          </summary>
          <form action={editarNota.bind(null, n.id, clienteId)} className="mt-3 space-y-2 border-t border-stone-100 pt-3">
            <select name="categoria" className="campo sm:w-72" defaultValue={n.categoria}>
              {opcoes(CATEGORIA_NOTA).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
            </select>
            <textarea name="texto" rows={4} defaultValue={n.texto} className="campo" />
            <p className="text-xs text-stone-500">Para apagar a nota, deixe o texto vazio e salve.</p>
            <button className="botao-claro">Salvar nota</button>
          </form>
        </details>
      ))}
      {(notas ?? []).length === 0 && <p className="text-sm text-stone-500">Nenhuma nota ainda.</p>}
    </div>
  );
}

async function AbaArquivos({ clienteId, trabalhoId }: { clienteId: string; trabalhoId: string }) {
  const supabase = await supabaseServidor();
  const { data: arquivos } = await supabase.from("arquivos").select("*").eq("trabalho_id", trabalhoId).order("criado_em", { ascending: false });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Object.entries(GRUPO_ARQUIVO).map(([grupo, rotulo]) => {
        const lista = (arquivos ?? []).filter((a) => a.grupo === grupo);
        return (
          <section key={grupo} className="cartao">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">{rotulo}</h2>
              <span className="text-sm text-stone-500">{lista.length}</span>
            </div>
            <div className="mb-3 space-y-2">
              {lista.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.nome_arquivo}</p>
                    <p className="text-xs text-stone-500">
                      {grupo === "entregue" ? `Versão ${a.versao} · enviado ${data(a.enviado_em, true)}` : `Versão ${a.versao} · ${data(a.criado_em, true)}`}
                      {grupo === "pronto" && ` · ${a.etapa_pronto === "agendado" ? `agendado ${data(a.agendado_para, true)}` : ETAPA_PRONTO[a.etapa_pronto]}`}
                    </p>
                  </div>
                  <AbrirArquivo caminho={a.caminho_storage} nome={a.nome_arquivo} mime={a.tipo_mime} />
                  {grupo === "pronto" && (
                    <form action={mudarEtapaArquivo.bind(null, a.id, clienteId)} className="flex w-full flex-wrap gap-2">
                      <select name="etapa" defaultValue={a.etapa_pronto} className="campo w-auto py-1.5 text-sm">
                        <option value="aguardando_aprovacao">Aguardando aprovação</option>
                        <option value="aprovado">Aprovado</option>
                        <option value="agendado">Agendar envio</option>
                        <option value="entregue">Já enviei ao cliente</option>
                      </select>
                      <input name="agendado_para" type="datetime-local" defaultValue={paraCampoDataHora(a.agendado_para)} className="campo w-auto py-1.5 text-sm" />
                      <button className="botao-claro px-3 py-1.5 text-xs">Atualizar</button>
                    </form>
                  )}
                  <form action={apagarArquivo.bind(null, a.id, a.caminho_storage, clienteId)}>
                    <button className="text-xs text-stone-400 hover:text-rose-600">Apagar</button>
                  </form>
                </div>
              ))}
            </div>
            <EnviarArquivos trabalhoId={trabalhoId} clienteId={clienteId} grupo={grupo} />
          </section>
        );
      })}
    </div>
  );
}

async function AbaHistorico({ clienteId }: { clienteId: string }) {
  const supabase = await supabaseServidor();
  const { data: eventos } = await supabase.from("historico").select("*").eq("cliente_id", clienteId).order("criado_em", { ascending: false }).limit(300);
  return (
    <section className="cartao">
      <ol className="relative ml-2 border-l-2 border-marca-clara">
        {(eventos ?? []).map((e) => (
          <li key={e.id} className="mb-4 ml-4">
            <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-marca" />
            <p className="text-xs text-stone-500">{data(e.criado_em, true)}</p>
            <p className="text-sm font-medium">{EVENTO[e.evento] ?? e.evento}</p>
            {e.descricao && <p className="text-sm text-stone-600">{e.descricao}</p>}
          </li>
        ))}
      </ol>
      {(eventos ?? []).length === 0 && <p className="text-sm text-stone-500">Nada registrado ainda.</p>}
    </section>
  );
}

async function AbaPagamentos({ clienteId, t }: { clienteId: string; t: Linha }) {
  const supabase = await supabaseServidor();
  const [{ data: pags }, { data: comprovantes }] = await Promise.all([
    supabase.from("pagamentos").select("*, arquivos(nome_arquivo, caminho_storage, tipo_mime)").eq("trabalho_id", t.id).order("data_hora"),
    supabase.from("arquivos").select("id, nome_arquivo").eq("trabalho_id", t.id).eq("grupo", "recebido").order("criado_em", { ascending: false }),
  ]);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Info rotulo="Valor" valor={reais(t.valor_total)} />
        <Info rotulo="Pago" valor={reais(t.valor_pago)} />
        <Info rotulo="Falta" valor={reais(t.valor_falta)} />
      </div>
      <Secao titulo="Pagamentos" vazio="Nenhum pagamento registrado.">
        {(pags ?? []).map((p) => (
          <div key={p.id} className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 py-2.5 last:border-0">
            <div>
              <p className={`font-semibold ${Number(p.valor) < 0 ? "text-rose-700" : ""}`}>{reais(p.valor)} <span className="text-sm font-normal text-stone-500">· {PARTE[p.parte]}</span></p>
              <p className="text-sm text-stone-600">{FORMA[p.forma]}{p.banco ? ` · ${p.banco}` : ""} · {data(p.data_hora)}{p.liquido ? ` · líquido ${reais(p.liquido)}` : ""}</p>
              {p.observacao && <p className="text-xs text-stone-500">{p.observacao}</p>}
              {p.status === "a_conferir" && <Selo cor="bg-amber-100 text-amber-800">A conferir</Selo>}
            </div>
            <div className="flex items-center gap-3">
              {p.arquivos && <AbrirArquivo caminho={p.arquivos.caminho_storage} nome={p.arquivos.nome_arquivo} mime={p.arquivos.tipo_mime} />}
              <form action={apagarPagamento.bind(null, p.id, clienteId)}><button className="text-xs text-stone-400 hover:text-rose-600">Apagar</button></form>
            </div>
          </div>
        ))}
      </Secao>
      <section className="cartao">
        <h2 className="mb-3 font-semibold">Registrar pagamento</h2>
        <form action={adicionarPagamento.bind(null, t.id, clienteId)} className="grid gap-3 sm:grid-cols-3">
          <div><label className="rotulo">Valor (R$)</label><input name="valor" required inputMode="decimal" className="campo" /></div>
          <div><label className="rotulo">Parte</label><select name="parte" className="campo" defaultValue="final_50">{opcoes(PARTE).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
          <div><label className="rotulo">Forma</label><select name="forma" className="campo" defaultValue="pix">{opcoes(FORMA).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
          <div><label className="rotulo">Banco</label><input name="banco" defaultValue="PagBank" className="campo" /></div>
          <div><label className="rotulo">Data e hora</label><input name="data_hora" type="datetime-local" defaultValue={paraCampoDataHora(new Date().toISOString())} className="campo" /></div>
          <div><label className="rotulo">Líquido (cartão)</label><input name="liquido" inputMode="decimal" className="campo" /></div>
          <div className="sm:col-span-2"><label className="rotulo">Comprovante</label>
            <select name="comprovante_arquivo_id" className="campo" defaultValue="">
              <option value="">Sem comprovante</option>
              {(comprovantes ?? []).map((a) => <option key={a.id} value={a.id}>{a.nome_arquivo}</option>)}
            </select>
            <p className="mt-1 text-xs text-stone-500">Envie o comprovante em Arquivos → Recebidos e escolha aqui.</p>
          </div>
          <div><label className="rotulo">Observação</label><input name="observacao" className="campo" /></div>
          <div className="sm:col-span-3"><button className="botao">Registrar</button></div>
        </form>
      </section>
    </div>
  );
}

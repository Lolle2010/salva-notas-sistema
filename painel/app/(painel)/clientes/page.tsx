import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { LinhaLink, SeloStatus, Titulo } from "@/components/ui";
import { STATUS, opcoes } from "@/lib/rotulos";
import { data, reais } from "@/lib/formato";
import { telefoneBonito } from "@/lib/telefone";

export const dynamic = "force-dynamic";

const ORDEM_QUADRO = ["orcamento", "agendado", "em_producao", "correcao", "pronto", "entregue", "aguardando_pagamento", "concluido", "cancelado"];

type Params = Promise<{ busca?: string; status?: string; ver?: string }>;

export default async function Clientes({ searchParams }: { searchParams: Params }) {
  const { busca = "", status = "", ver = "lista" } = await searchParams;
  const supabase = await supabaseServidor();

  let q = supabase
    .from("trabalhos_resumo")
    .select("id, cliente_id, cliente_nome, tipo_descricao, status, prazo_entrega, valor_total, valor_falta, criado_em, atualizado_em")
    .order("atualizado_em", { ascending: false })
    .limit(500);
  if (status) q = q.eq("status", status);
  const { data: trabalhos } = await q;

  // A busca olha nome, telefone, curso e faculdade.
  let idsBusca: Set<string> | null = null;
  if (busca.trim()) {
    const termo = busca.trim().replace(/[%,()]/g, " ");
    const digitos = termo.replace(/\D/g, "");
    const filtros = [`nome.ilike.%${termo}%`, `curso.ilike.%${termo}%`, `faculdade.ilike.%${termo}%`];
    if (digitos.length >= 4) filtros.push(`whatsapp.ilike.%${digitos}%`);
    const { data: achados } = await supabase.from("clientes").select("id").or(filtros.join(","));
    idsBusca = new Set((achados ?? []).map((c) => c.id));
  }
  const lista = (trabalhos ?? []).filter((t) => !idsBusca || idsBusca.has(t.cliente_id));

  // Clientes sem nenhum trabalho também aparecem na lista (quando não há filtro de status).
  let semTrabalho: { id: string; nome: string; whatsapp: string | null }[] = [];
  if (!status) {
    const { data: todos } = await supabase.from("clientes").select("id, nome, whatsapp, trabalhos(id)").order("criado_em", { ascending: false }).limit(500);
    semTrabalho = (todos ?? []).filter((c) => (c.trabalhos as unknown[]).length === 0 && (!idsBusca || idsBusca.has(c.id)));
  }

  const link = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(busca ? { busca } : {}), ...(status ? { status } : {}), ver, ...extra });
    return `/clientes?${p}`;
  };

  return (
    <>
      <Titulo acao={<Link href="/clientes/novo" className="botao">+ Novo cliente</Link>}>Clientes</Titulo>

      <form className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input name="busca" defaultValue={busca} placeholder="Buscar por nome, telefone, curso ou faculdade" className="campo" />
        <select name="status" defaultValue={status} className="campo sm:w-56">
          <option value="">Todos os status</option>
          {opcoes(STATUS).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
        </select>
        <input type="hidden" name="ver" value={ver} />
        <button className="botao">Filtrar</button>
      </form>

      <div className="mb-4 inline-flex rounded-xl border border-stone-300 bg-white p-1 text-sm">
        <Link href={link({ ver: "lista" })} className={`rounded-lg px-3 py-1.5 ${ver === "lista" ? "bg-marca text-white" : ""}`}>Lista</Link>
        <Link href={link({ ver: "quadro" })} className={`rounded-lg px-3 py-1.5 ${ver === "quadro" ? "bg-marca text-white" : ""}`}>Quadro</Link>
      </div>

      {ver === "quadro" ? (
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
          {ORDEM_QUADRO.filter((s) => (!status || s === status) && lista.some((t) => t.status === s)).map((s) => {
            const col = lista.filter((t) => t.status === s);
            return (
              <div key={s} className="w-[80vw] max-w-72 shrink-0 snap-start rounded-2xl bg-stone-100 p-2">
                <div className="flex items-center justify-between px-2 py-1.5">
                  <SeloStatus status={s} />
                  <span className="text-sm text-stone-500">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.slice(0, 60).map((t) => (
                    <Link key={t.id} href={`/clientes/${t.cliente_id}`} className="block rounded-xl bg-white p-3 shadow-sm">
                      <p className="font-medium">{t.cliente_nome}</p>
                      <p className="line-clamp-2 text-sm text-stone-600">{t.tipo_descricao}</p>
                      <div className="mt-1 flex justify-between text-xs text-stone-500">
                        <span>{t.prazo_entrega ? `Prazo ${data(t.prazo_entrega)}` : ""}</span>
                        {Number(t.valor_falta) > 0 && <span className="font-semibold text-amber-700">Falta {reais(t.valor_falta)}</span>}
                      </div>
                    </Link>
                  ))}
                  {col.length > 60 && <p className="px-2 text-xs text-stone-500">E mais {col.length - 60}. Use a busca para achar.</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="cartao">
          {lista.length === 0 && semTrabalho.length === 0 && <p className="text-sm text-stone-500">Nenhum cliente encontrado.</p>}
          {semTrabalho.map((c) => (
            <LinhaLink key={c.id} href={`/clientes/${c.id}`}>
              <div><p className="font-medium">{c.nome}</p><p className="text-sm text-stone-500">{telefoneBonito(c.whatsapp)}</p></div>
              <span className="text-xs text-stone-500">Sem trabalho</span>
            </LinhaLink>
          ))}
          {lista.map((t) => (
            <LinhaLink key={t.id} href={`/clientes/${t.cliente_id}`}>
              <div className="min-w-0">
                <p className="font-medium">{t.cliente_nome}</p>
                <p className="truncate text-sm text-stone-600">{t.tipo_descricao}</p>
              </div>
              <div className="shrink-0 text-right">
                <SeloStatus status={t.status} />
                {Number(t.valor_falta) > 0 && <p className="mt-1 text-xs font-semibold text-amber-700">Falta {reais(t.valor_falta)}</p>}
              </div>
            </LinhaLink>
          ))}
        </div>
      )}
    </>
  );
}

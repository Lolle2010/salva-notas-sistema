import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Numero, Titulo } from "@/components/ui";
import { ImportarCsv } from "@/components/ImportarCsv";
import { CANAL, STATUS_LEAD, opcoes } from "@/lib/rotulos";
import { mudarStatusLead } from "./acoes";

export const dynamic = "force-dynamic";

const FUNIL = ["abordado", "respondeu", "orcamento", "fechou"];

type SP = Promise<{ canal?: string; status?: string; prioridade?: string; banca?: string }>;

export default async function Leads({ searchParams }: { searchParams: SP }) {
  const f = await searchParams;
  const supabase = await supabaseServidor();
  const { data: todos } = await supabase.from("leads").select("*").order("criado_em", { ascending: false }).limit(2000);
  const base = (todos ?? []).filter((l) => !f.canal || l.canal === f.canal);
  const lista = base.filter((l) =>
    (!f.status || l.status === f.status) &&
    (!f.prioridade || (l.prioridade ?? "").toLowerCase() === f.prioridade.toLowerCase()) &&
    (!f.banca || (l.data_banca ?? "").toLowerCase().includes(f.banca.toLowerCase())),
  );
  const prioridades = [...new Set((todos ?? []).map((l) => l.prioridade).filter(Boolean))] as string[];

  // Funil: quem chegou em cada etapa (quem fechou também respondeu e recebeu orçamento).
  const ordem = (l: { status: string; respondeu_em: string | null }) =>
    l.status === "perdido" ? (l.respondeu_em ? 1 : 0) : FUNIL.indexOf(l.status);
  const etapas = FUNIL.map((s, i) => ({ s, n: base.filter((l) => ordem(l) >= i).length }));
  const abordados = base.filter((l) => l.status !== "novo").length;
  const fechados = base.filter((l) => l.status === "fechou").length;

  return (
    <>
      <Titulo>Leads</Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/leads" className={`rounded-full px-3 py-1.5 text-sm ${!f.canal ? "bg-marca text-white" : "bg-white border border-stone-300"}`}>Todas as redes</Link>
        {opcoes(CANAL).map((c) => (
          <Link key={c.valor} href={`/leads?canal=${c.valor}`} className={`rounded-full px-3 py-1.5 text-sm ${f.canal === c.valor ? "bg-marca text-white" : "bg-white border border-stone-300"}`}>
            {c.rotulo} <span className="opacity-70">({(todos ?? []).filter((l) => l.canal === c.valor).length})</span>
          </Link>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {etapas.map((e) => <Numero key={e.s} rotulo={STATUS_LEAD[e.s]} valor={e.n} />)}
        <Numero rotulo="Conversão real" valor={abordados ? `${((fechados / abordados) * 100).toFixed(1).replace(".", ",")}%` : "–"} detalhe={`${fechados} de ${abordados} abordados`} />
      </div>

      <div className="mb-4"><ImportarCsv /></div>

      <form className="mb-3 grid gap-2 sm:grid-cols-4">
        {f.canal && <input type="hidden" name="canal" value={f.canal} />}
        <select name="status" defaultValue={f.status ?? ""} className="campo"><option value="">Todos os status</option>{opcoes(STATUS_LEAD).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>
        <select name="prioridade" defaultValue={f.prioridade ?? ""} className="campo"><option value="">Todas as prioridades</option>{prioridades.map((p) => <option key={p} value={p}>{p}</option>)}</select>
        <input name="banca" defaultValue={f.banca ?? ""} placeholder="Data da banca (ex.: 12/2026)" className="campo" />
        <button className="botao">Filtrar</button>
      </form>

      <div className="cartao overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500">
            <tr><th className="p-3">Lead</th><th className="p-3">Rede</th><th className="p-3">Prioridade</th><th className="p-3">Banca</th><th className="p-3">Abordagem</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {lista.map((l) => (
              <tr key={l.id} className="border-t border-stone-100 align-top">
                <td className="p-3 font-medium">{l.evidencia ? <a href={l.evidencia} target="_blank" className="text-marca">{l.lead}</a> : l.lead}
                  {l.sinal && <p className="text-xs font-normal text-stone-500">{l.sinal}</p>}</td>
                <td className="p-3">{CANAL[l.canal]}</td>
                <td className="p-3">{l.prioridade}</td>
                <td className="p-3">{l.data_banca}</td>
                <td className="p-3 text-stone-600">{l.angulo_abordagem}{l.proximo_passo && <p className="text-xs text-stone-500">Próximo: {l.proximo_passo}</p>}</td>
                <td className="p-3">
                  <form action={mudarStatusLead.bind(null, l.id)} className="flex gap-1">
                    <select name="status" defaultValue={l.status} className="campo w-auto py-1 text-xs">{opcoes(STATUS_LEAD).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>
                    <button className="botao-claro px-2 py-1 text-xs">OK</button>
                  </form>
                </td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={6} className="p-4 text-stone-500">Nenhum lead ainda. Importe a planilha do Muse acima.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

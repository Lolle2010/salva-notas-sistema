import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Barra, Numero, Secao, Titulo } from "@/components/ui";
import { diaISO, reais, somarDias } from "@/lib/formato";
import { lerConfig, limitesDoMes } from "@/lib/dados";
import { ORIGEM, TIPO } from "@/lib/rotulos";

export const dynamic = "force-dynamic";

type Pag = { valor: number; data_hora: string; trabalhos: { tipo: string; clientes: { origem: string | null } } };

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const hoje = diaISO();
  const mes = (await searchParams).mes ?? hoje.slice(0, 7);
  const { de, ate } = limitesDoMes(mes);
  const supabase = await supabaseServidor();
  const [{ data: pags }, { data: aReceber }, metas, { data: todosMeses }] = await Promise.all([
    supabase.from("pagamentos").select("valor, data_hora, trabalhos(tipo, clientes(origem))").eq("status", "confirmado").gte("data_hora", de).lt("data_hora", ate),
    supabase.from("trabalhos_resumo").select("valor_falta").gt("valor_falta", 0).neq("status", "cancelado"),
    lerConfig<Record<string, number>>("meta_mensal"),
    supabase.from("pagamentos").select("valor, data_hora").eq("status", "confirmado").gte("data_hora", `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}-01T00:00:00-03:00`).lt("data_hora", ate),
  ]);
  const lista = (pags ?? []) as unknown as Pag[];
  const total = lista.reduce((s, p) => s + Number(p.valor), 0);
  const meta = Number(metas?.[mes] ?? 0);
  const somaEntre = (a: string, b: string) => lista.filter((p) => { const d = diaISO(new Date(p.data_hora)); return d >= a && d <= b; }).reduce((s, p) => s + Number(p.valor), 0);
  const hojeTotal = somaEntre(hoje, hoje);
  const diaSemana = new Date(`${hoje}T12:00:00-03:00`).getUTCDay();
  const semana = somaEntre(somarDias(hoje, -((diaSemana + 6) % 7)), hoje);
  const totalReceber = (aReceber ?? []).reduce((s, t) => s + Number(t.valor_falta), 0);

  const agrupar = (chave: (p: Pag) => string) => {
    const m = new Map<string, number>();
    for (const p of lista) m.set(chave(p), (m.get(chave(p)) ?? 0) + Number(p.valor));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const porTipo = agrupar((p) => TIPO[p.trabalhos?.tipo] ?? "Outro");
  const porOrigem = agrupar((p) => ORIGEM[p.trabalhos?.clientes?.origem ?? ""] ?? "Não informado");

  const meses = new Map<string, number>();
  for (const p of todosMeses ?? []) {
    const k = diaISO(new Date(p.data_hora)).slice(0, 7);
    meses.set(k, (meses.get(k) ?? 0) + Number(p.valor));
  }
  const historico = [...meses.entries()].sort();
  const maior = Math.max(1, ...historico.map((x) => x[1]));
  const [ano, m] = mes.split("-").map(Number);
  const ant = m === 1 ? `${ano - 1}-12` : `${ano}-${String(m - 1).padStart(2, "0")}`;
  const prox = m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, "0")}`;
  const nomeMes = new Date(`${mes}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <>
      <Titulo>Financeiro</Titulo>
      <div className="mb-4 flex items-center gap-2">
        <Link href={`/financeiro?mes=${ant}`} className="botao-claro px-3 py-1.5">‹</Link>
        <span className="text-lg font-semibold">{nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}</span>
        <Link href={`/financeiro?mes=${prox}`} className="botao-claro px-3 py-1.5">›</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Numero rotulo="Faturado no mês" valor={reais(total)} detalhe={meta ? `${Math.round((total / meta) * 100)}% da meta de ${reais(meta)}` : "Sem meta definida"} />
        {mes === hoje.slice(0, 7) && <Numero rotulo="Hoje" valor={reais(hojeTotal)} />}
        {mes === hoje.slice(0, 7) && <Numero rotulo="Esta semana" valor={reais(semana)} />}
        <Numero rotulo="A receber (todos os trabalhos)" valor={reais(totalReceber)} />
      </div>
      {meta > 0 && (
        <div className="cartao mt-3">
          <Barra pct={(total / meta) * 100} />
          <p className="mt-2 text-sm font-medium text-marca-escura">{total >= meta ? "Meta batida! 🎉" : `Faltam ${reais(meta - total)} para a meta.`}</p>
        </div>
      )}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Secao titulo="Por tipo de serviço" vazio="Nenhum pagamento neste mês.">
          {porTipo.map(([k, v]) => <Linha key={k} rotulo={k} valor={v} total={total} />)}
        </Secao>
        <Secao titulo="Por origem do cliente" vazio="Nenhum pagamento neste mês.">
          {porOrigem.map(([k, v]) => <Linha key={k} rotulo={k} valor={v} total={total} />)}
        </Secao>
        <section className="cartao md:col-span-2">
          <h2 className="mb-3 font-semibold">Mês a mês</h2>
          <div className="flex h-44 items-end gap-2">
            {historico.map(([k, v]) => (
              <Link key={k} href={`/financeiro?mes=${k}`} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-stone-500">{Math.round(v / 100) / 10}k</span>
                <div className={`w-full rounded-t-lg ${k === mes ? "bg-marca" : "bg-marca/30"}`} style={{ height: `${(v / maior) * 120}px` }} />
                <span className="text-[10px] text-stone-500">{k.slice(5)}/{k.slice(2, 4)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Linha({ rotulo, valor, total }: { rotulo: string; valor: number; total: number }) {
  return (
    <div className="py-1.5">
      <div className="flex justify-between text-sm"><span>{rotulo}</span><span className="font-semibold">{reais(valor)}</span></div>
      <Barra pct={total ? (valor / total) * 100 : 0} />
    </div>
  );
}

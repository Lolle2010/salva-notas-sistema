import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Titulo } from "@/components/ui";
import { diaISO, hora } from "@/lib/formato";
import { limitesDoMes } from "@/lib/dados";

export const dynamic = "force-dynamic";

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

type Item = { quando: string; tipo: "entrega" | "banca"; texto: string; cliente: string; clienteId: string; feito: boolean };

export default async function Agenda({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string }> }) {
  const sp = await searchParams;
  const hoje = diaISO();
  const mes = sp.mes ?? hoje.slice(0, 7);
  const [ano, m] = mes.split("-").map(Number);
  const { de, ate } = limitesDoMes(mes);
  const supabase = await supabaseServidor();

  const [{ data: entregas }, { data: bancas }] = await Promise.all([
    supabase.from("entregas").select("id, descricao, prazo, status, trabalhos(clientes(id, nome))").gte("prazo", de).lt("prazo", ate).order("prazo"),
    supabase.from("trabalhos").select("id, data_banca, tipo_descricao, clientes(id, nome)").gte("data_banca", de).lt("data_banca", ate),
  ]);

  const porDia = new Map<string, Item[]>();
  const add = (i: Item) => {
    const d = diaISO(new Date(i.quando));
    porDia.set(d, [...(porDia.get(d) ?? []), i]);
  };
  for (const e of entregas ?? []) {
    const cli = (e.trabalhos as unknown as { clientes: { id: string; nome: string } })?.clientes;
    add({ quando: e.prazo, tipo: "entrega", texto: e.descricao, cliente: cli?.nome, clienteId: cli?.id, feito: e.status === "entregue" });
  }
  for (const b of bancas ?? []) {
    const cli = b.clientes as unknown as { id: string; nome: string };
    add({ quando: b.data_banca!, tipo: "banca", texto: `Banca · ${b.tipo_descricao ?? ""}`, cliente: cli?.nome, clienteId: cli?.id, feito: false });
  }

  const primeiroDiaSemana = new Date(Date.UTC(ano, m - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  const celulas: (string | null)[] = [...Array(primeiroDiaSemana).fill(null), ...Array.from({ length: diasNoMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)];
  const ant = m === 1 ? `${ano - 1}-12` : `${ano}-${String(m - 1).padStart(2, "0")}`;
  const prox = m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, "0")}`;
  const diaSel = sp.dia ?? (hoje.startsWith(mes) ? hoje : null);
  const itensDia = diaSel ? (porDia.get(diaSel) ?? []).sort((a, b) => a.quando.localeCompare(b.quando)) : [];

  return (
    <>
      <Titulo>Agenda</Titulo>
      <div className="cartao">
        <div className="mb-3 flex items-center justify-between">
          <Link href={`/agenda?mes=${ant}`} className="botao-claro px-3 py-1.5">‹</Link>
          <h2 className="text-lg font-semibold">{MESES[m - 1].charAt(0).toUpperCase() + MESES[m - 1].slice(1)} de {ano}</h2>
          <Link href={`/agenda?mes=${prox}`} className="botao-claro px-3 py-1.5">›</Link>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-stone-500">
          {SEMANA.map((s) => <div key={s} className="py-1">{s}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {celulas.map((d, i) => {
            if (!d) return <div key={i} />;
            const itens = porDia.get(d) ?? [];
            const ent = itens.filter((x) => x.tipo === "entrega").length;
            const ban = itens.filter((x) => x.tipo === "banca").length;
            return (
              <Link key={d} href={`/agenda?mes=${mes}&dia=${d}`}
                className={`flex min-h-16 flex-col rounded-xl border p-1.5 text-left text-xs ${d === diaSel ? "border-marca bg-marca-clara" : "border-stone-100 bg-stone-50"} ${d === hoje ? "ring-2 ring-marca/40" : ""}`}>
                <span className="font-semibold">{Number(d.slice(8))}</span>
                {ent > 0 && <span className="mt-auto rounded bg-violet-200 px-1 text-violet-900">{ent} entrega{ent > 1 ? "s" : ""}</span>}
                {ban > 0 && <span className="mt-0.5 rounded bg-amber-200 px-1 text-amber-900">{ban} banca{ban > 1 ? "s" : ""}</span>}
              </Link>
            );
          })}
        </div>
      </div>

      {diaSel && (
        <section className="cartao mt-4">
          <h2 className="mb-2 font-semibold">{new Date(`${diaSel}T12:00:00-03:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</h2>
          {itensDia.length === 0 && <p className="text-sm text-stone-500">Nada marcado neste dia.</p>}
          {itensDia.map((x, i) => (
            <Link key={i} href={`/clientes/${x.clienteId}`} className="flex items-start gap-3 border-b border-stone-100 py-2.5 last:border-0">
              <span className="w-12 shrink-0 text-sm font-semibold">{hora(x.quando)}</span>
              <div className="min-w-0">
                <p className="font-medium">{x.cliente}</p>
                <p className={`text-sm ${x.feito ? "text-stone-400 line-through" : "text-stone-600"}`}>{x.texto}</p>
              </div>
              <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs ${x.tipo === "banca" ? "bg-amber-100 text-amber-800" : x.feito ? "bg-green-100 text-green-800" : "bg-violet-100 text-violet-800"}`}>
                {x.tipo === "banca" ? "Banca" : x.feito ? "Entregue" : "Entrega"}
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

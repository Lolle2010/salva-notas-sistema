import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/server";
import { Titulo } from "@/components/ui";
import { AREA, opcoes } from "@/lib/rotulos";
import { diaISO } from "@/lib/formato";
import { alternarTarefa, apagarTarefa, criarTarefa } from "./acoes";

export const dynamic = "force-dynamic";

export default async function Tarefas({ searchParams }: { searchParams: Promise<{ area?: string; feitas?: string }> }) {
  const { area = "", feitas } = await searchParams;
  const supabase = await supabaseServidor();
  let q = supabase.from("tarefas").select("*").order("feito").order("data", { nullsFirst: false }).order("hora", { nullsFirst: true }).limit(500);
  if (area) q = q.eq("area", area);
  if (!feitas) q = q.eq("feito", false);
  const { data: tarefas } = await q;
  const hoje = diaISO();

  return (
    <>
      <Titulo>Tarefas</Titulo>
      <form action={criarTarefa} className="cartao mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]">
        <input name="titulo" required placeholder="Nova tarefa" className="campo" />
        <select name="area" defaultValue={area || "trabalho"} className="campo">{opcoes(AREA).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select>
        <input name="data" type="date" defaultValue={hoje} className="campo" />
        <input name="hora" type="time" className="campo" />
        <button className="botao">Adicionar</button>
      </form>

      <div className="mb-3 flex flex-wrap gap-2">
        <Link href={`/tarefas${feitas ? "?feitas=1" : ""}`} className={`rounded-full px-3 py-1.5 text-sm ${!area ? "bg-marca text-white" : "border border-stone-300 bg-white"}`}>Todas</Link>
        {opcoes(AREA).map((o) => (
          <Link key={o.valor} href={`/tarefas?area=${o.valor}${feitas ? "&feitas=1" : ""}`} className={`rounded-full px-3 py-1.5 text-sm ${area === o.valor ? "bg-marca text-white" : "border border-stone-300 bg-white"}`}>{o.rotulo}</Link>
        ))}
        <Link href={`/tarefas?${new URLSearchParams({ ...(area ? { area } : {}), ...(feitas ? {} : { feitas: "1" }) })}`} className="ml-auto text-sm text-marca">
          {feitas ? "Esconder feitas" : "Mostrar feitas"}
        </Link>
      </div>

      <div className="cartao divide-y divide-stone-100 p-0">
        {(tarefas ?? []).map((t) => {
          const atrasada = !t.feito && t.data && t.data < hoje;
          return (
            <div key={t.id} className="flex items-start gap-3 px-4 py-3">
              <form action={alternarTarefa.bind(null, t.id, !t.feito)}>
                <button aria-label={t.feito ? "Marcar como não feita" : "Marcar como feita"}
                  className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-lg border-2 ${t.feito ? "border-marca bg-marca text-white" : "border-stone-300"}`}>
                  {t.feito ? "✓" : ""}
                </button>
              </form>
              <div className="min-w-0 flex-1">
                <p className={t.feito ? "text-stone-400 line-through" : ""}>{t.titulo}</p>
                <p className={`text-xs ${atrasada ? "text-rose-600" : "text-stone-500"}`}>
                  {AREA[t.area]}{t.data ? ` · ${t.data === hoje ? "hoje" : new Date(`${t.data}T12:00:00-03:00`).toLocaleDateString("pt-BR")}` : ""}{t.hora ? ` às ${t.hora.slice(0, 5)}` : ""}{atrasada ? " · atrasada" : ""}
                </p>
              </div>
              <form action={apagarTarefa.bind(null, t.id)}><button className="text-xs text-stone-400 hover:text-rose-600">Apagar</button></form>
            </div>
          );
        })}
        {(tarefas ?? []).length === 0 && <p className="p-4 text-sm text-stone-500">Nenhuma tarefa pendente. ✨</p>}
      </div>
    </>
  );
}

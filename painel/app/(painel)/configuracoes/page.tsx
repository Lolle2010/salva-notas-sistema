import { Titulo } from "@/components/ui";
import { Formulario } from "@/components/Formulario";
import { supabaseServidor } from "@/lib/supabase/server";
import { mesAtual } from "@/lib/dados";
import { salvarGeral, salvarModelo, salvarPrecos, salvarRecursos } from "./acoes";

export const dynamic = "force-dynamic";

const RECURSOS: Record<string, string> = {
  briefing: "Formulário de briefing depois do pagamento",
  cobranca_automatica: "Cobrança automática do restante",
  recuperacao_orcamentos: "Recuperação de orçamentos (1, 3 e 7 dias)",
  pos_venda: "Pós-venda (nota, feedback, indicação)",
  indicacao: "Programa de indicação",
  prova_social: "Banco de prova social",
  pix_automatico: "Confirmação automática de Pix",
  agenda_inteligente: "Agenda inteligente",
  parecer_do_dia: "Parecer do dia às 22h",
  reativacao_base: "Reativação da base antiga",
};

const USO: Record<string, string> = { orcamento: "Orçamento", entrega: "Entrega", cobranca: "Cobrança", pix: "Pix", outro: "Outro" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type C = Record<string, any>;

export default async function Configuracoes() {
  const supabase = await supabaseServidor();
  const [{ data: linhas }, { data: modelos }] = await Promise.all([
    supabase.from("configuracoes").select("chave, valor"),
    supabase.from("modelos_mensagem").select("*").order("atalho"),
  ]);
  const c: C = Object.fromEntries((linhas ?? []).map((l) => [l.chave, l.valor]));
  const mes = mesAtual();
  const hc = c.preco_horas_complementares ?? {};
  const faixas = [...(hc.faixas ?? []), {}, {}, {}, {}].slice(0, 4);
  const nomeMes = new Date(`${mes}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <>
      <Titulo>Configurações</Titulo>
      <div className="space-y-4">
        <section className="cartao">
          <h2 className="mb-3 font-semibold">Geral</h2>
          <Formulario acao={salvarGeral}>
            <input type="hidden" name="mes" value={mes} />
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="rotulo">Meta de {nomeMes} (R$)</label><input name="meta" defaultValue={c.meta_mensal?.[mes] ?? ""} inputMode="decimal" className="campo" /></div>
              <div><label className="rotulo">Agente em silêncio das</label><input name="silencio_inicio" type="time" defaultValue={c.horario_silencio_agente?.inicio} className="campo" /></div>
              <div><label className="rotulo">até as</label><input name="silencio_fim" type="time" defaultValue={c.horario_silencio_agente?.fim} className="campo" /></div>
            </div>
            <fieldset>
              <legend className="rotulo">Nível de autonomia do agente</legend>
              <div className="space-y-2">
                {[
                  ["1", "Nível 1: só cria rascunhos e atualiza a ficha. Nada é enviado sem você aprovar."],
                  ["2", "Nível 2: envia sozinho o simples (preço da tabela, Pix, confirmação de pagamento)."],
                  ["3", "Nível 3: também envia arquivos agendados e cobra o restante."],
                ].map(([v, t]) => (
                  <label key={v} className="flex items-start gap-2 text-sm">
                    <input type="radio" name="nivel" value={v} defaultChecked={String(c.nivel_autonomia_agente ?? 1) === v} className="mt-0.5 h-4 w-4 accent-marca" />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
          </Formulario>
        </section>

        <section className="cartao">
          <h2 className="mb-3 font-semibold">Preços e regras</h2>
          <Formulario acao={salvarPrecos}>
            <h3 className="text-sm font-semibold text-stone-600">Correção + formatação + retirada de IA (por página)</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="rotulo">Até 50 páginas (R$)</label><input name="corr_ate50" defaultValue={c.preco_correcao_formatacao_ia?.ate_50_paginas} className="campo" inputMode="decimal" /></div>
              <div><label className="rotulo">Acima de 50 páginas (R$)</label><input name="corr_acima50" defaultValue={c.preco_correcao_formatacao_ia?.acima_50_paginas} className="campo" inputMode="decimal" /></div>
            </div>
            <h3 className="text-sm font-semibold text-stone-600">Pacote Pré-Banca</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="rotulo">Valor (R$)</label><input name="prebanca_valor" defaultValue={c.preco_pre_banca?.valor} className="campo" inputMode="decimal" /></div>
              <div><label className="rotulo">Entregar quantos dias antes da banca</label><input name="prebanca_dias" defaultValue={c.preco_pre_banca?.entregar_dias_antes_da_banca} className="campo" inputMode="numeric" /></div>
            </div>
            <h3 className="text-sm font-semibold text-stone-600">Horas complementares</h3>
            <div className="space-y-2">
              {faixas.map((fx: C, i: number) => (
                <div key={i} className="grid grid-cols-3 gap-2">
                  <div><label className="rotulo text-xs">{i === 0 ? "De" : "De (horas)"}</label><input name={`hc_de_${i}`} defaultValue={i === 0 ? 1 : fx.de_horas ?? ""} disabled={i === 0} className="campo" inputMode="numeric" /></div>
                  <div><label className="rotulo text-xs">Até (horas)</label><input name={`hc_ate_${i}`} defaultValue={fx.ate_horas ?? ""} className="campo" inputMode="numeric" /></div>
                  <div><label className="rotulo text-xs">Valor (R$)</label><input name={`hc_valor_${i}`} defaultValue={fx.valor ?? ""} className="campo" inputMode="decimal" /></div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="rotulo">Prazo (dias úteis)</label><input name="hc_prazo" defaultValue={hc.prazo_dias_uteis} className="campo" inputMode="numeric" /></div>
              <div><label className="rotulo">Crédito em até (vezes)</label><input name="hc_parcelas" defaultValue={hc.credito_parcelas_max} className="campo" inputMode="numeric" /></div>
            </div>
            <h3 className="text-sm font-semibold text-stone-600">Urgência, desconto e Pix</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div><label className="rotulo">Urgência mínima (%)</label><input name="urg_min" defaultValue={c.taxa_urgencia?.minimo_pct} className="campo" inputMode="decimal" /></div>
              <div><label className="rotulo">Urgência máxima (%)</label><input name="urg_max" defaultValue={c.taxa_urgencia?.maximo_pct} className="campo" inputMode="decimal" /></div>
              <div><label className="rotulo">Desconto máx. no Pix (%)</label><input name="desc_pix" defaultValue={c.desconto_pix_maximo_pct} className="campo" inputMode="decimal" /></div>
              <div><label className="rotulo">Banco do Pix</label><input name="banco_pix" defaultValue={c.banco_pix_padrao} className="campo" /></div>
            </div>
            <div>
              <label className="rotulo">Resposta para quem pede estágio</label>
              <textarea name="resposta_estagio" rows={3} defaultValue={c.servicos_nao_aceitos?.resposta} className="campo" />
            </div>
          </Formulario>
        </section>

        <section className="cartao">
          <h2 className="mb-1 font-semibold">Recursos novos</h2>
          <p className="mb-3 text-sm text-stone-600">Ligue quando cada um estiver pronto. Eles começam a funcionar nas próximas fases.</p>
          <Formulario acao={salvarRecursos}>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(RECURSOS).map(([k, t]) => (
                <label key={k} className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm">
                  <input type="checkbox" name={k} defaultChecked={Boolean(c.recursos_ligados?.[k])} className="h-5 w-5 accent-marca" />
                  {t}
                </label>
              ))}
            </div>
          </Formulario>
        </section>

        <section className="cartao">
          <h2 className="mb-1 font-semibold">Modelos de mensagem</h2>
          <p className="mb-3 text-sm text-stone-600">
            Cole aqui as suas respostas rápidas do WhatsApp. Use {"{valor}"}, {"{nome}"} etc. onde o texto muda. Para apagar um modelo, deixe o texto vazio e salve.
          </p>
          <div className="space-y-3">
            {(modelos ?? []).map((m) => (
              <details key={m.id} className="rounded-xl border border-stone-200 p-3">
                <summary className="cursor-pointer font-mono text-sm font-semibold text-marca">{m.atalho} <span className="font-sans font-normal text-stone-500">· {USO[m.uso]}</span></summary>
                <div className="mt-3"><FormModelo id={m.id} m={m} /></div>
              </details>
            ))}
            <details className="rounded-xl border border-dashed border-stone-300 p-3" open={(modelos ?? []).length === 0}>
              <summary className="cursor-pointer text-sm font-semibold">+ Novo modelo</summary>
              <div className="mt-3"><FormModelo id={null} m={{}} /></div>
            </details>
          </div>
        </section>
      </div>
    </>
  );
}

function FormModelo({ id, m }: { id: string | null; m: C }) {
  return (
    <Formulario acao={salvarModelo.bind(null, id)} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="atalho" defaultValue={m.atalho} required placeholder="/tcc20pgs" className="campo font-mono" />
        <select name="uso" defaultValue={m.uso ?? "outro"} className="campo">{Object.entries(USO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      </div>
      <textarea name="texto" defaultValue={m.texto} rows={8} className="campo font-sans text-sm" placeholder="Texto da mensagem" />
    </Formulario>
  );
}

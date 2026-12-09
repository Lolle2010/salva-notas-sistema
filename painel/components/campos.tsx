import { ORIGEM, STATUS, TIPO, opcoes } from "@/lib/rotulos";
import { paraCampoDataHora } from "@/lib/formato";
import { telefoneBonito } from "@/lib/telefone";

type Cliente = Partial<{
  nome: string; whatsapp: string | null; instagram: string | null; tiktok: string | null; curso: string | null;
  faculdade: string | null; cidade_uf: string | null; orientador: string | null; periodo: string | null;
  origem: string | null; ja_foi_cliente: boolean; observacoes_gerais: string | null;
}>;

type Trabalho = Partial<{
  tipo: string; tipo_descricao: string | null; titulo_tema: string | null; paginas: number | null; norma: string | null;
  valor_total: number; taxa_urgencia_pct: number; desconto_pct: number; status: string; prazo_entrega: string | null;
  data_banca: string | null; correcoes_gratuitas: boolean;
}>;

function Campo({ nome, rotulo, valor, tipo = "text", dica, ...resto }: { nome: string; rotulo: string; valor?: string | number | null; tipo?: string; dica?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type={tipo} defaultValue={valor ?? ""} className="campo" {...resto} />
      {dica && <p className="mt-1 text-xs text-stone-500">{dica}</p>}
    </div>
  );
}

function Escolha({ nome, rotulo, valor, lista, vazio }: { nome: string; rotulo: string; valor?: string | null; lista: Record<string, string>; vazio?: string }) {
  return (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <select id={nome} name={nome} defaultValue={valor ?? ""} className="campo">
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes(lista).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </div>
  );
}

export function CamposCliente({ c = {} }: { c?: Cliente }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><Campo nome="nome" rotulo="Nome completo" valor={c.nome} required /></div>
      <Campo nome="whatsapp" rotulo="WhatsApp" valor={telefoneBonito(c.whatsapp)} tipo="tel" placeholder="11 91234-5678" />
      <Escolha nome="origem" rotulo="Como chegou" valor={c.origem} lista={ORIGEM} vazio="Não sei" />
      <Campo nome="instagram" rotulo="Instagram" valor={c.instagram} placeholder="@perfil" />
      <Campo nome="tiktok" rotulo="TikTok" valor={c.tiktok} placeholder="@perfil" />
      <Campo nome="curso" rotulo="Curso" valor={c.curso} />
      <Campo nome="faculdade" rotulo="Faculdade" valor={c.faculdade} />
      <Campo nome="cidade_uf" rotulo="Cidade/UF" valor={c.cidade_uf} placeholder="Salvador/BA" />
      <Campo nome="orientador" rotulo="Orientador(a)" valor={c.orientador} />
      <Campo nome="periodo" rotulo="Período" valor={c.periodo} placeholder="8º semestre" />
      <label className="flex items-center gap-2 self-end pb-3 text-sm">
        <input type="checkbox" name="ja_foi_cliente" defaultChecked={c.ja_foi_cliente} className="h-5 w-5 accent-marca" />
        Já foi cliente antes
      </label>
      <div className="sm:col-span-2">
        <label className="rotulo" htmlFor="observacoes_gerais">Observações gerais</label>
        <textarea id="observacoes_gerais" name="observacoes_gerais" defaultValue={c.observacoes_gerais ?? ""} rows={2} className="campo" />
      </div>
    </div>
  );
}

export function CamposTrabalho({ t = {}, mostrarCorrecao = false }: { t?: Trabalho; mostrarCorrecao?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Escolha nome="tipo" rotulo="Tipo de serviço" valor={t.tipo ?? "tcc_zero"} lista={TIPO} />
      <Escolha nome="status" rotulo="Status" valor={t.status ?? "agendado"} lista={STATUS} />
      <div className="sm:col-span-2"><Campo nome="tipo_descricao" rotulo="Descrição curta" valor={t.tipo_descricao} placeholder="TCC de 30 páginas" /></div>
      <div className="sm:col-span-2"><Campo nome="titulo_tema" rotulo="Título ou tema" valor={t.titulo_tema} /></div>
      <Campo nome="paginas" rotulo="Páginas" valor={t.paginas} tipo="number" min={1} />
      <Campo nome="norma" rotulo="Norma" valor={t.norma} placeholder="ABNT, APA, manual da faculdade…" list="normas" />
      <datalist id="normas"><option value="ABNT" /><option value="APA" /><option value="Vancouver" /><option value="RASBRAN" /><option value="Manual da faculdade" /></datalist>
      <Campo nome="valor_total" rotulo="Valor total (R$)" valor={t.valor_total} inputMode="decimal" />
      <div className="grid grid-cols-2 gap-3">
        <Campo nome="taxa_urgencia_pct" rotulo="Urgência (%)" valor={t.taxa_urgencia_pct || ""} inputMode="decimal" />
        <Campo nome="desconto_pct" rotulo="Desconto (%)" valor={t.desconto_pct || ""} inputMode="decimal" />
      </div>
      <Campo nome="prazo_entrega" rotulo="Prazo de entrega" valor={paraCampoDataHora(t.prazo_entrega)} tipo="datetime-local" />
      <Campo nome="data_banca" rotulo="Data da banca" valor={paraCampoDataHora(t.data_banca)} tipo="datetime-local" />
      {mostrarCorrecao && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="correcoes_gratuitas" defaultChecked={t.correcoes_gratuitas ?? true} className="h-5 w-5 accent-marca" />
          Correções gratuitas (sem limite, quando a faculdade ou o orientador pedir)
        </label>
      )}
    </div>
  );
}

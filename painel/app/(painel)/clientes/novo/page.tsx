import { Titulo } from "@/components/ui";
import { CamposCliente, CamposTrabalho } from "@/components/campos";
import { Formulario } from "@/components/Formulario";
import { FORMA, PARTE, opcoes } from "@/lib/rotulos";
import { criarCliente } from "../acoes";

export default function NovoCliente() {
  return (
    <>
      <Titulo>Novo cliente</Titulo>
      <Formulario acao={criarCliente} botao="Cadastrar cliente">
        <section className="cartao space-y-3">
          <h2 className="font-semibold">Dados do cliente</h2>
          <CamposCliente />
          <div>
            <label className="rotulo" htmlFor="cpf">CPF</label>
            <input id="cpf" name="cpf" inputMode="numeric" placeholder="000.000.000-00" className="campo sm:w-64" />
            <p className="mt-1 text-xs text-stone-500">Fica guardado protegido e aparece escondido na ficha.</p>
          </div>
        </section>
        <section className="cartao space-y-3">
          <h2 className="font-semibold">Primeiro trabalho</h2>
          <CamposTrabalho />
        </section>
        <section className="cartao space-y-3">
          <h2 className="font-semibold">Pagamento recebido</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <div><label className="rotulo" htmlFor="pagamento_valor">Valor (R$)</label><input id="pagamento_valor" name="pagamento_valor" inputMode="decimal" className="campo" /></div>
            <div><label className="rotulo" htmlFor="pagamento_parte">Parte</label>
              <select id="pagamento_parte" name="pagamento_parte" className="campo" defaultValue="entrada_50">{opcoes(PARTE).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
            <div><label className="rotulo" htmlFor="pagamento_forma">Forma</label>
              <select id="pagamento_forma" name="pagamento_forma" className="campo" defaultValue="pix">{opcoes(FORMA).map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
            <div><label className="rotulo" htmlFor="pagamento_banco">Banco</label><input id="pagamento_banco" name="pagamento_banco" defaultValue="PagBank" className="campo" /></div>
          </div>
          <p className="text-xs text-stone-500">Deixe o valor em branco se ainda não pagou. Os arquivos você envia na ficha, depois de cadastrar.</p>
        </section>
      </Formulario>
    </>
  );
}

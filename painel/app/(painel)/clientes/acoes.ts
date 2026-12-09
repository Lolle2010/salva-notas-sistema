"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";
import { paraE164 } from "@/lib/telefone";
import { deCampoDataHora } from "@/lib/formato";

const txt = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v || null;
};
const num = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").replace(/\./g, "").replace(",", ".").trim();
  return v ? Number(v) : null;
};

export type Resultado = { erro?: string } | undefined;

function dadosCliente(f: FormData) {
  return {
    nome: txt(f, "nome")!,
    whatsapp: paraE164(txt(f, "whatsapp")),
    instagram: txt(f, "instagram"),
    tiktok: txt(f, "tiktok"),
    curso: txt(f, "curso"),
    faculdade: txt(f, "faculdade"),
    cidade_uf: txt(f, "cidade_uf"),
    orientador: txt(f, "orientador"),
    periodo: txt(f, "periodo"),
    origem: txt(f, "origem"),
    ja_foi_cliente: f.get("ja_foi_cliente") === "on",
    observacoes_gerais: txt(f, "observacoes_gerais"),
  };
}

function dadosTrabalho(f: FormData) {
  return {
    tipo: txt(f, "tipo") ?? "outro",
    tipo_descricao: txt(f, "tipo_descricao"),
    titulo_tema: txt(f, "titulo_tema"),
    paginas: num(f, "paginas"),
    norma: txt(f, "norma"),
    valor_total: num(f, "valor_total") ?? 0,
    taxa_urgencia_pct: num(f, "taxa_urgencia_pct") ?? 0,
    desconto_pct: num(f, "desconto_pct") ?? 0,
    status: txt(f, "status") ?? "agendado",
    prazo_entrega: deCampoDataHora(f.get("prazo_entrega")),
    data_banca: deCampoDataHora(f.get("data_banca")),
  };
}

function erroAmigavel(msg: string) {
  if (msg.includes("clientes_whatsapp_key")) return "Já existe um cliente com esse WhatsApp. Use a busca para achar a ficha dele.";
  if (msg.includes("whatsapp_check")) return "O WhatsApp não parece certo. Digite com DDD, por exemplo 11 91234-5678.";
  if (msg.includes("cpf_valido")) return "Esse CPF não é válido. Confira os números.";
  return "Não deu para salvar. Confira os campos e tente de novo.";
}

export async function criarCliente(_: Resultado, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServidor();
  if (txt(f, "whatsapp") && !paraE164(txt(f, "whatsapp"))) return { erro: erroAmigavel("whatsapp_check") };
  const { data: cli, error } = await supabase.from("clientes").insert(dadosCliente(f)).select("id").single();
  if (error) return { erro: erroAmigavel(error.message) };

  const cpf = txt(f, "cpf");
  if (cpf) {
    const { error: e2 } = await supabase.from("clientes_cpf").insert({ cliente_id: cli.id, cpf });
    if (e2) return { erro: "Cliente salvo, mas o CPF não é válido. Abra a ficha e corrija." };
  }

  if (txt(f, "tipo")) {
    const { data: trab, error: e3 } = await supabase.from("trabalhos").insert({ ...dadosTrabalho(f), cliente_id: cli.id }).select("id").single();
    if (e3) return { erro: "Cliente salvo, mas o trabalho não. Abra a ficha e adicione." };
    const valorPago = num(f, "pagamento_valor");
    if (valorPago && valorPago > 0) {
      await supabase.from("pagamentos").insert({
        trabalho_id: trab.id, valor: valorPago, parte: txt(f, "pagamento_parte") ?? "entrada_50",
        forma: txt(f, "pagamento_forma") ?? "pix", banco: txt(f, "pagamento_banco") ?? "PagBank",
      });
    }
    const prazo = deCampoDataHora(f.get("prazo_entrega"));
    if (prazo) {
      await supabase.from("entregas").insert({ trabalho_id: trab.id, descricao: txt(f, "tipo_descricao") ?? "Entrega", prazo });
    }
  }
  revalidatePath("/clientes");
  redirect(`/clientes/${cli.id}`);
}

export async function salvarCliente(id: string, _: Resultado, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServidor();
  if (txt(f, "whatsapp") && !paraE164(txt(f, "whatsapp"))) return { erro: erroAmigavel("whatsapp_check") };
  const { error } = await supabase.from("clientes").update(dadosCliente(f)).eq("id", id);
  if (error) return { erro: erroAmigavel(error.message) };
  revalidatePath(`/clientes/${id}`);
  return {};
}

export async function salvarCpf(clienteId: string, _: Resultado, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServidor();
  const cpf = txt(f, "cpf");
  if (!cpf) {
    await supabase.from("clientes_cpf").delete().eq("cliente_id", clienteId);
  } else {
    const { error } = await supabase.from("clientes_cpf").upsert({ cliente_id: clienteId, cpf });
    if (error) return { erro: erroAmigavel(error.message) };
  }
  revalidatePath(`/clientes/${clienteId}`);
  return {};
}

export async function verCpf(clienteId: string) {
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("clientes_cpf").select("cpf").eq("cliente_id", clienteId).maybeSingle();
  if (!data) return null;
  return data.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

export async function criarTrabalho(clienteId: string, _: Resultado, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServidor();
  const { data: trab, error } = await supabase.from("trabalhos").insert({ ...dadosTrabalho(f), cliente_id: clienteId }).select("id").single();
  if (error) return { erro: erroAmigavel(error.message) };
  const prazo = deCampoDataHora(f.get("prazo_entrega"));
  if (prazo) await supabase.from("entregas").insert({ trabalho_id: trab.id, descricao: txt(f, "tipo_descricao") ?? "Entrega", prazo });
  revalidatePath(`/clientes/${clienteId}`);
  redirect(`/clientes/${clienteId}?trabalho=${trab.id}`);
}

export async function salvarTrabalho(id: string, clienteId: string, _: Resultado, f: FormData): Promise<Resultado> {
  const supabase = await supabaseServidor();
  const { error } = await supabase.from("trabalhos").update({ ...dadosTrabalho(f), correcoes_gratuitas: f.get("correcoes_gratuitas") === "on" }).eq("id", id);
  if (error) return { erro: erroAmigavel(error.message) };
  revalidatePath(`/clientes/${clienteId}`);
  return {};
}

export async function adicionarNota(trabalhoId: string, clienteId: string, f: FormData) {
  const supabase = await supabaseServidor();
  const texto = txt(f, "texto");
  if (!texto) return;
  await supabase.from("notas").insert({ trabalho_id: trabalhoId, categoria: txt(f, "categoria") ?? "observacao", texto, origem: "carolle" });
  revalidatePath(`/clientes/${clienteId}`);
}

export async function editarNota(id: string, clienteId: string, f: FormData) {
  const supabase = await supabaseServidor();
  const texto = txt(f, "texto");
  if (!texto) await supabase.from("notas").delete().eq("id", id);
  else await supabase.from("notas").update({ texto, categoria: txt(f, "categoria") ?? "observacao" }).eq("id", id);
  revalidatePath(`/clientes/${clienteId}`);
}

export async function adicionarPagamento(trabalhoId: string, clienteId: string, f: FormData) {
  const supabase = await supabaseServidor();
  const valor = num(f, "valor");
  if (!valor) return;
  const parte = txt(f, "parte") ?? "outro";
  await supabase.from("pagamentos").insert({
    trabalho_id: trabalhoId,
    valor: parte === "estorno" ? -Math.abs(valor) : Math.abs(valor),
    parte,
    forma: txt(f, "forma") ?? "pix",
    banco: txt(f, "banco"),
    data_hora: deCampoDataHora(f.get("data_hora")) ?? new Date().toISOString(),
    liquido: num(f, "liquido"),
    observacao: txt(f, "observacao"),
    comprovante_arquivo_id: txt(f, "comprovante_arquivo_id"),
  });
  revalidatePath(`/clientes/${clienteId}`);
}

export async function apagarPagamento(id: string, clienteId: string) {
  const supabase = await supabaseServidor();
  await supabase.from("pagamentos").delete().eq("id", id);
  revalidatePath(`/clientes/${clienteId}`);
}

export async function adicionarEntrega(trabalhoId: string, clienteId: string, f: FormData) {
  const supabase = await supabaseServidor();
  const prazo = deCampoDataHora(f.get("prazo"));
  if (!prazo) return;
  await supabase.from("entregas").insert({ trabalho_id: trabalhoId, descricao: txt(f, "descricao") ?? "Entrega", prazo });
  revalidatePath(`/clientes/${clienteId}`);
}

export async function mudarEntrega(id: string, clienteId: string, status: string) {
  const supabase = await supabaseServidor();
  await supabase.from("entregas").update({ status, entregue_em: status === "entregue" ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath(`/clientes/${clienteId}`);
}

// ---------- arquivos ----------
export async function registrarArquivo(dados: {
  trabalho_id: string; cliente_id: string; grupo: string; nome_arquivo: string; tipo_mime: string; tamanho: number;
  caminho_storage: string; descricao?: string;
}) {
  const supabase = await supabaseServidor();
  const { data: ultimos } = await supabase.from("arquivos").select("versao").eq("trabalho_id", dados.trabalho_id)
    .eq("nome_arquivo", dados.nome_arquivo).order("versao", { ascending: false }).limit(1);
  const versao = (ultimos?.[0]?.versao ?? 0) + 1;
  const { cliente_id, ...resto } = dados;
  const { error } = await supabase.from("arquivos").insert({
    ...resto, versao, etapa_pronto: dados.grupo === "pronto" ? "aguardando_aprovacao" : null,
  });
  if (error) {
    await supabase.storage.from("arquivos").remove([dados.caminho_storage]);
    return { erro: "Não deu para registrar o arquivo." };
  }
  revalidatePath(`/clientes/${cliente_id}`);
  return {};
}

export async function linkArquivo(caminho: string, baixar = false) {
  const supabase = await supabaseServidor();
  const nome = caminho.split("/").pop()!.replace(/^\d+-/, "");
  const { data } = await supabase.storage.from("arquivos").createSignedUrl(caminho, 300, baixar ? { download: nome } : undefined);
  return data?.signedUrl ?? null; // link vale 5 minutos
}

export async function mudarEtapaArquivo(id: string, clienteId: string, f: FormData) {
  const supabase = await supabaseServidor();
  const etapa = txt(f, "etapa");
  if (etapa === "entregue") {
    await supabase.from("arquivos").update({ enviado_em: new Date().toISOString() }).eq("id", id);
  } else {
    const agendado = etapa === "agendado" ? deCampoDataHora(f.get("agendado_para")) : null;
    if (etapa === "agendado" && !agendado) return;
    await supabase.from("arquivos").update({ etapa_pronto: etapa, agendado_para: agendado }).eq("id", id);
  }
  revalidatePath(`/clientes/${clienteId}`);
  revalidatePath("/");
}

export async function apagarArquivo(id: string, caminho: string, clienteId: string) {
  const supabase = await supabaseServidor();
  await supabase.storage.from("arquivos").remove([caminho]);
  await supabase.from("arquivos").delete().eq("id", id);
  revalidatePath(`/clientes/${clienteId}`);
}

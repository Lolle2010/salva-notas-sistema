// Nomes bonitos para os códigos guardados no banco.
export const STATUS: Record<string, string> = {
  orcamento: "Orçamento",
  agendado: "Agendado",
  em_producao: "Em produção",
  pronto: "Pronto",
  entregue: "Entregue",
  aguardando_pagamento: "Aguardando pagamento",
  correcao: "Em correção",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const COR_STATUS: Record<string, string> = {
  orcamento: "bg-stone-100 text-stone-700",
  agendado: "bg-sky-100 text-sky-800",
  em_producao: "bg-violet-100 text-violet-800",
  pronto: "bg-emerald-100 text-emerald-800",
  entregue: "bg-teal-100 text-teal-800",
  aguardando_pagamento: "bg-amber-100 text-amber-800",
  correcao: "bg-orange-100 text-orange-800",
  concluido: "bg-green-100 text-green-800",
  cancelado: "bg-rose-100 text-rose-800",
};

export const TIPO: Record<string, string> = {
  tcc_zero: "TCC do zero",
  artigo: "Artigo",
  correcao_formatacao_ia: "Correção + formatação + retirada de IA",
  pre_banca: "Pacote Pré-Banca",
  antiplagio: "Relatório antiplágio",
  pos_graduacao: "Pós-graduação",
  pre_projeto: "Pré-projeto",
  horas_complementares: "Horas complementares",
  estagio: "Estágio (antigo)",
  outro: "Outro",
};

export const ORIGEM: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  threads: "Threads",
  indicacao: "Indicação",
  muse: "Muse (prospecção)",
  base_antiga: "Base antiga",
  outro: "Outro",
};

export const CATEGORIA_NOTA: Record<string, string> = {
  pedido_do_cliente: "Pedido do cliente",
  manual_faculdade: "Manual da faculdade",
  correcao_orientador: "Correção do orientador",
  combinado_prazo: "Combinado de prazo",
  combinado_valor: "Combinado de valor",
  observacao: "Observação",
};

export const PARTE: Record<string, string> = {
  entrada_50: "Entrada (50%)",
  final_50: "Restante (50%)",
  integral: "Valor integral",
  urgencia: "Taxa de urgência",
  estorno: "Estorno (devolução)",
  outro: "Outro",
};

export const FORMA: Record<string, string> = {
  pix: "Pix",
  credito_link: "Crédito (link)",
  debito: "Débito",
  outro: "Outro",
};

export const GRUPO_ARQUIVO: Record<string, string> = {
  recebido: "Recebidos",
  pronto: "Prontos",
  entregue: "Entregues",
  relatorio: "Relatórios",
};

export const ETAPA_PRONTO: Record<string, string> = {
  aguardando_aprovacao: "Aguardando sua aprovação",
  aprovado: "Aprovado",
  agendado: "Agendado",
};

export const CANAL: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  threads: "Threads",
  outro: "Outro",
};

export const STATUS_LEAD: Record<string, string> = {
  novo: "Novo",
  abordado: "Abordado",
  respondeu: "Respondeu",
  orcamento: "Orçamento",
  fechou: "Fechou",
  perdido: "Perdido",
};

export const AREA: Record<string, string> = {
  trabalho: "Trabalho",
  casa: "Casa",
  pessoal: "Pessoal",
  financas: "Finanças",
};

export const EVENTO: Record<string, string> = {
  cliente_criado: "Cliente cadastrado",
  trabalho_criado: "Novo trabalho",
  pagamento_recebido: "Pagamento recebido",
  arquivo_recebido: "Arquivo recebido",
  arquivo_pronto: "Arquivo pronto",
  arquivo_entregue: "Arquivo entregue",
  relatorio_adicionado: "Relatório adicionado",
  correcao_pedida: "Correção pedida",
  status_mudou: "Status mudou",
  nota_adicionada: "Nota adicionada",
  entrega_feita: "Entrega feita",
  cpf_registrado: "CPF registrado",
};

export function opcoes(mapa: Record<string, string>) {
  return Object.entries(mapa).map(([valor, rotulo]) => ({ valor, rotulo }));
}

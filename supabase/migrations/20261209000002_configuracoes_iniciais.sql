-- =============================================================
-- Sistema Salva-Notas · Migração 2 · Preços e regras iniciais
-- Tudo aqui pode ser mudado depois pela tela de Configurações.
-- =============================================================

insert into public.configuracoes (chave, valor, descricao) values
  ('preco_correcao_formatacao_ia', '{"ate_50_paginas": 10, "acima_50_paginas": 6}',
   'Correção + formatação + retirada de IA (pacote). Valor por página, em reais.'),
  ('preco_pre_banca', '{"valor": 150, "entregar_dias_antes_da_banca": 4}',
   'Pacote Pré-Banca (slides + roteiro + 50 perguntas).'),
  ('taxa_urgencia', '{"minimo_pct": 15, "maximo_pct": 30, "so_quando_cliente_pedir": true}',
   'Taxa de urgência. Menor quanto maior o valor do trabalho. Nunca oferecer antes.'),
  ('desconto_pix_maximo_pct', '10',
   'Desconto máximo no Pix.'),
  ('pagamento', '{"entrada_pct": 50, "final_pct": 50, "tudo_na_entrega_so_para_quem_ja_foi_cliente": true}',
   'Regra de pagamento.'),
  ('banco_pix_padrao', '"PagBank"',
   'Banco onde o Pix cai.'),
  ('arredondamento', '{"modo": "para_baixo", "exemplos": ["188 vira 180", "1.012 vira 990"]}',
   'Valores sempre redondos, arredondando para baixo.'),
  ('meta_mensal', '{"2026-12": 10000}',
   'Meta de faturamento de cada mês (ano-mês), em reais.'),
  ('horario_silencio_agente', '{"inicio": "23:00", "fim": "07:00"}',
   'Horário em que o agente não envia mensagens.'),
  ('nivel_autonomia_agente', '1',
   'Nível 1: só rascunhos. Nível 2: envia o simples. Nível 3: também entrega e cobra.'),
  ('servicos_nao_aceitos', '{"servicos": ["estagio"], "resposta": "Oi! No momento não estamos mais fazendo estágio, mas se precisar de ajuda com TCC, artigo, apresentação ou horas complementares, é com a gente."}',
   'Serviços recusados e a resposta padrão.'),
  ('recursos_ligados', '{"briefing": false, "cobranca_automatica": false, "recuperacao_orcamentos": false, "pos_venda": false, "indicacao": false, "prova_social": false, "pix_automatico": false, "agenda_inteligente": false, "parecer_do_dia": false, "reativacao_base": false}',
   'Melhorias novas que podem ser ligadas e desligadas.')
on conflict (chave) do nothing;

insert into public.configuracoes (chave, valor, descricao) values
  ('preco_horas_complementares', '{"faixas": [{"ate_horas": 100, "valor": 90}, {"de_horas": 101, "ate_horas": 200, "valor": 160}, {"de_horas": 201, "ate_horas": 300, "valor": 220}, {"de_horas": 301, "ate_horas": 400, "valor": 260}], "acima_de_400_horas": "perguntar_carolle", "prazo_dias_uteis": 8, "credito_parcelas_max": 6, "outro_tipo_de_atividade": "pedir o manual da faculdade e passar para a Carolle"}',
   'Atividades complementares: preço por faixa de horas, entrega em 8 dias úteis, crédito em até 6x.')
on conflict (chave) do nothing;

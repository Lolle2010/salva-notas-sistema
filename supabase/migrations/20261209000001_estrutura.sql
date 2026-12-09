-- =============================================================
-- Sistema Salva-Notas · Migração 1 · Estrutura do banco
-- Tabelas, regras automáticas (triggers) e proteção de acesso (RLS).
-- =============================================================

create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- Funções auxiliares
-- -------------------------------------------------------------

-- Atualiza a coluna atualizado_em sempre que uma linha muda.
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- Quem pode usar o painel. Só entra aqui o usuário da Carolle.
create table public.acesso_painel (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  nome      text not null default 'Carolle',
  criado_em timestamptz not null default now()
);

-- Verdadeiro quando quem está logado tem acesso ao painel.
create or replace function public.eh_carolle()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.acesso_painel where user_id = auth.uid());
$$;

-- -------------------------------------------------------------
-- clientes
-- -------------------------------------------------------------
create table public.clientes (
  id                 uuid primary key default gen_random_uuid(),
  nome               text not null,
  whatsapp           text unique check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  outros_numeros     text[] not null default '{}',
  instagram          text,
  tiktok             text,
  curso              text,
  faculdade          text,
  cidade_uf          text,
  orientador         text,
  periodo            text,
  origem             text check (origem in ('tiktok','instagram','threads','indicacao','muse','base_antiga','outro')),
  ja_foi_cliente     boolean not null default false,
  observacoes_gerais text,
  legado_id          text unique, -- id no app antigo, usado só na importação
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);
create trigger clientes_atualizado before update on public.clientes
  for each row execute function public.tocar_atualizado_em();
create index clientes_nome_idx on public.clientes using gin (to_tsvector('portuguese', nome));

-- -------------------------------------------------------------
-- trabalhos
-- -------------------------------------------------------------
create table public.trabalhos (
  id                  uuid primary key default gen_random_uuid(),
  cliente_id          uuid not null references public.clientes(id) on delete cascade,
  tipo                text not null check (tipo in ('tcc_zero','artigo','correcao_formatacao_ia','pre_banca','antiplagio','pos_graduacao','pre_projeto','estagio','horas_complementares','outro')),
  tipo_descricao      text, -- texto livre, ex.: "Pré-Banca com urgência"
  titulo_tema         text,
  paginas             integer check (paginas is null or paginas > 0),
  norma               text, -- ABNT, APA, Vancouver, RASBRAN, manual da faculdade
  valor_total         numeric(10,2) not null default 0 check (valor_total >= 0),
  taxa_urgencia_pct   numeric(5,2) not null default 0 check (taxa_urgencia_pct between 0 and 100),
  desconto_pct        numeric(5,2) not null default 0 check (desconto_pct between 0 and 100),
  status              text not null default 'orcamento' check (status in ('orcamento','agendado','em_producao','pronto','entregue','aguardando_pagamento','correcao','concluido','cancelado')),
  prazo_entrega       timestamptz,
  data_banca          timestamptz,
  correcoes_gratuitas boolean not null default true,
  legado_id           text unique,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);
create trigger trabalhos_atualizado before update on public.trabalhos
  for each row execute function public.tocar_atualizado_em();
create index trabalhos_cliente_idx on public.trabalhos (cliente_id);
create index trabalhos_status_idx on public.trabalhos (status);
create index trabalhos_prazo_idx on public.trabalhos (prazo_entrega);

-- Slides de Pré-Banca não têm correção gratuita (valor padrão ao criar).
create or replace function public.trabalhos_padrao_correcao()
returns trigger language plpgsql as $$
begin
  if new.tipo = 'pre_banca' and tg_op = 'INSERT' then
    new.correcoes_gratuitas := false;
  end if;
  return new;
end $$;
create trigger trabalhos_correcao_padrao before insert on public.trabalhos
  for each row execute function public.trabalhos_padrao_correcao();

-- -------------------------------------------------------------
-- mensagens (espelho do WhatsApp)
-- -------------------------------------------------------------
create table public.mensagens (
  id               uuid primary key default gen_random_uuid(),
  cliente_id       uuid references public.clientes(id) on delete cascade,
  telefone         text not null, -- número de quem conversa, mesmo antes de virar cliente
  direcao          text not null check (direcao in ('entrada','saida')),
  autor            text not null check (autor in ('cliente','carolle_app','carolle_painel','agente')),
  tipo             text not null default 'texto' check (tipo in ('texto','imagem','documento','audio','video','figurinha','outro')),
  conteudo         text,
  midia_arquivo_id uuid, -- liga com arquivos.id (chave criada mais abaixo)
  wa_message_id    text unique,
  status_envio     text check (status_envio in ('pendente','enviada','entregue','lida','falhou')),
  favorita         boolean not null default false, -- elogio, nota ou feedback (prova social)
  respondida       boolean not null default false,
  criado_em        timestamptz not null default now()
);
create index mensagens_cliente_idx on public.mensagens (cliente_id, criado_em);
create index mensagens_telefone_idx on public.mensagens (telefone, criado_em);

-- -------------------------------------------------------------
-- notas (pedidos e combinados)
-- -------------------------------------------------------------
create table public.notas (
  id          uuid primary key default gen_random_uuid(),
  trabalho_id uuid not null references public.trabalhos(id) on delete cascade,
  categoria   text not null default 'observacao' check (categoria in ('pedido_do_cliente','manual_faculdade','correcao_orientador','combinado_prazo','combinado_valor','observacao')),
  texto       text not null,
  origem      text not null default 'carolle' check (origem in ('agente','carolle','importacao')),
  mensagem_id uuid references public.mensagens(id) on delete set null,
  criado_em   timestamptz not null default now()
);
create index notas_trabalho_idx on public.notas (trabalho_id);

-- -------------------------------------------------------------
-- arquivos
-- -------------------------------------------------------------
create table public.arquivos (
  id                   uuid primary key default gen_random_uuid(),
  trabalho_id          uuid not null references public.trabalhos(id) on delete cascade,
  grupo                text not null check (grupo in ('recebido','pronto','entregue','relatorio')),
  etapa_pronto         text check (etapa_pronto in ('aguardando_aprovacao','aprovado','agendado')),
  nome_arquivo         text not null,
  tipo_mime            text,
  tamanho              bigint,
  caminho_storage      text not null unique,
  versao               integer not null default 1 check (versao > 0),
  descricao            text,
  agendado_para        timestamptz,
  enviado_em           timestamptz,
  mensagem_whatsapp_id text,
  criado_em            timestamptz not null default now(),
  constraint etapa_so_em_pronto check (grupo = 'pronto' or etapa_pronto is null),
  constraint agendado_tem_data check (etapa_pronto is distinct from 'agendado' or agendado_para is not null)
);
create index arquivos_trabalho_idx on public.arquivos (trabalho_id, grupo);
create index arquivos_agendados_idx on public.arquivos (agendado_para) where etapa_pronto = 'agendado';

alter table public.mensagens
  add constraint mensagens_midia_fk foreign key (midia_arquivo_id) references public.arquivos(id) on delete set null;

-- Regra: arquivo "pronto" que foi enviado passa sozinho para "entregue".
create or replace function public.arquivos_pronto_vira_entregue()
returns trigger language plpgsql as $$
begin
  if new.grupo = 'pronto' and new.enviado_em is not null then
    new.grupo := 'entregue';
    new.etapa_pronto := null;
  end if;
  return new;
end $$;
create trigger arquivos_entregue before insert or update on public.arquivos
  for each row execute function public.arquivos_pronto_vira_entregue();

-- -------------------------------------------------------------
-- pagamentos
-- -------------------------------------------------------------
create table public.pagamentos (
  id                     uuid primary key default gen_random_uuid(),
  trabalho_id            uuid not null references public.trabalhos(id) on delete cascade,
  valor                  numeric(10,2) not null check (valor > 0),
  parte                  text not null default 'outro' check (parte in ('entrada_50','final_50','integral','urgencia','outro')),
  forma                  text not null default 'pix' check (forma in ('pix','credito_link','debito','outro')),
  banco                  text default 'PagBank',
  data_hora              timestamptz not null default now(),
  comprovante_arquivo_id uuid references public.arquivos(id) on delete set null,
  status                 text not null default 'confirmado' check (status in ('confirmado','a_conferir')),
  liquido                numeric(10,2),
  observacao             text,
  legado_id              text unique,
  criado_em              timestamptz not null default now()
);
create index pagamentos_trabalho_idx on public.pagamentos (trabalho_id);
create index pagamentos_data_idx on public.pagamentos (data_hora);

-- -------------------------------------------------------------
-- entregas (agenda)
-- -------------------------------------------------------------
create table public.entregas (
  id          uuid primary key default gen_random_uuid(),
  trabalho_id uuid not null references public.trabalhos(id) on delete cascade,
  descricao   text not null,
  prazo       timestamptz not null,
  status      text not null default 'agendada' check (status in ('agendada','pronta','entregue','atrasada')),
  entregue_em timestamptz,
  legado_id   text unique,
  criado_em   timestamptz not null default now()
);
create index entregas_prazo_idx on public.entregas (prazo);

-- -------------------------------------------------------------
-- histórico (linha do tempo)
-- -------------------------------------------------------------
create table public.historico (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  uuid references public.clientes(id) on delete cascade,
  trabalho_id uuid references public.trabalhos(id) on delete cascade,
  evento      text not null,
  descricao   text,
  criado_em   timestamptz not null default now()
);
create index historico_cliente_idx on public.historico (cliente_id, criado_em desc);

-- -------------------------------------------------------------
-- rascunhos do agente
-- -------------------------------------------------------------
create table public.rascunhos (
  id         uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete cascade,
  telefone   text not null,
  texto      text not null,
  anexos     uuid[] not null default '{}',
  motivo     text,
  status     text not null default 'pendente' check (status in ('pendente','aprovado','editado','descartado','enviado')),
  criado_em  timestamptz not null default now()
);
create index rascunhos_pendentes_idx on public.rascunhos (criado_em) where status = 'pendente';

-- -------------------------------------------------------------
-- pendências "Somente Carolle"
-- -------------------------------------------------------------
create table public.pendencias_carolle (
  id         uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete cascade,
  telefone   text,
  assunto    text not null,
  detalhe    text,
  prioridade text not null default 'normal' check (prioridade in ('baixa','normal','alta','urgente')),
  resolvida  boolean not null default false,
  criado_em  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- leads (prospecção do Muse)
-- -------------------------------------------------------------
create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  prioridade       text,
  lead             text not null, -- o @ do perfil ou o número de WhatsApp
  canal            text not null check (canal in ('instagram','tiktok','whatsapp','threads','outro')),
  data_banca       text, -- vem da planilha como texto livre
  sinal            text,
  evidencia        text,
  angulo_abordagem text,
  status           text not null default 'abordado' check (status in ('novo','abordado','respondeu','orcamento','fechou','perdido')),
  proximo_passo    text,
  cliente_id       uuid references public.clientes(id) on delete set null,
  respondeu_em     timestamptz,
  fechou           boolean not null default false,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  unique (canal, lead) -- não duplica o mesmo lead dentro da mesma rede
);
create index leads_canal_idx on public.leads (canal, status);
create trigger leads_atualizado before update on public.leads
  for each row execute function public.tocar_atualizado_em();

-- -------------------------------------------------------------
-- tarefas
-- -------------------------------------------------------------
create table public.tarefas (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  area        text not null default 'trabalho' check (area in ('trabalho','casa','pessoal','financas')),
  data        date,
  hora        time,
  feito       boolean not null default false,
  trabalho_id uuid references public.trabalhos(id) on delete set null,
  legado_id   text unique,
  criado_em   timestamptz not null default now()
);

-- -------------------------------------------------------------
-- modelos de mensagem (respostas rápidas)
-- -------------------------------------------------------------
create table public.modelos_mensagem (
  id        uuid primary key default gen_random_uuid(),
  atalho    text not null unique check (atalho ~ '^/[a-z0-9_]+$'),
  texto     text not null,
  variaveis text[] not null default '{}',
  uso       text not null default 'outro' check (uso in ('orcamento','entrega','cobranca','pix','outro')),
  criado_em timestamptz not null default now()
);

-- Modelos oficiais da Meta (templates), usados fora da janela de 24 h.
create table public.templates_whatsapp (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  categoria  text not null default 'utility' check (categoria in ('utility','marketing','authentication')),
  idioma     text not null default 'pt_BR',
  texto      text not null,
  status     text not null default 'rascunho' check (status in ('rascunho','enviado','aprovado','rejeitado','pausado')),
  motivo_rejeicao text,
  criado_em  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- configurações (preços e regras editáveis)
-- -------------------------------------------------------------
create table public.configuracoes (
  chave         text primary key,
  valor         jsonb not null,
  descricao     text,
  atualizado_em timestamptz not null default now()
);
create trigger configuracoes_atualizado before update on public.configuracoes
  for each row execute function public.tocar_atualizado_em();

-- -------------------------------------------------------------
-- Resumo financeiro de cada trabalho (valor, pago, falta)
-- -------------------------------------------------------------
create view public.trabalhos_resumo with (security_invoker = true) as
select t.*,
       c.nome as cliente_nome,
       coalesce(p.pago, 0)                                   as valor_pago,
       greatest(t.valor_total - coalesce(p.pago, 0), 0)      as valor_falta
from public.trabalhos t
join public.clientes c on c.id = t.cliente_id
left join (
  select trabalho_id, sum(valor) as pago
  from public.pagamentos where status = 'confirmado'
  group by trabalho_id
) p on p.trabalho_id = t.id;

-- -------------------------------------------------------------
-- Histórico automático
-- -------------------------------------------------------------
create or replace function public.registrar_historico(p_trabalho uuid, p_evento text, p_descricao text)
returns void language plpgsql as $$
begin
  insert into public.historico (cliente_id, trabalho_id, evento, descricao)
  select t.cliente_id, t.id, p_evento, p_descricao from public.trabalhos t where t.id = p_trabalho;
end $$;

create or replace function public.hist_cliente() returns trigger language plpgsql as $$
begin
  insert into public.historico (cliente_id, evento, descricao) values (new.id, 'cliente_criado', 'Cliente cadastrado: ' || new.nome);
  return new;
end $$;
create trigger hist_cliente after insert on public.clientes
  for each row when (new.legado_id is null) execute function public.hist_cliente();

create or replace function public.hist_trabalho() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform public.registrar_historico(new.id, 'trabalho_criado', 'Novo trabalho: ' || coalesce(new.tipo_descricao, new.tipo));
  elsif new.status is distinct from old.status then
    perform public.registrar_historico(new.id, 'status_mudou', 'Status mudou de ' || old.status || ' para ' || new.status);
  end if;
  return new;
end $$;
create trigger hist_trabalho_novo after insert on public.trabalhos
  for each row when (new.legado_id is null) execute function public.hist_trabalho();
create trigger hist_trabalho_status after update of status on public.trabalhos
  for each row execute function public.hist_trabalho();

create or replace function public.hist_pagamento() returns trigger language plpgsql as $$
begin
  perform public.registrar_historico(new.trabalho_id, 'pagamento_recebido',
    'Pagamento de R$ ' || replace(to_char(new.valor, 'FM9999990.00'), '.', ',') || ' (' || new.parte || ', ' || new.forma || ')');
  return new;
end $$;
create trigger hist_pagamento after insert on public.pagamentos
  for each row when (new.legado_id is null) execute function public.hist_pagamento();

create or replace function public.hist_arquivo() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform public.registrar_historico(new.trabalho_id,
      case new.grupo when 'recebido' then 'arquivo_recebido' when 'pronto' then 'arquivo_pronto'
                     when 'entregue' then 'arquivo_entregue' else 'relatorio_adicionado' end,
      new.nome_arquivo);
  elsif new.grupo = 'entregue' and old.grupo <> 'entregue' then
    perform public.registrar_historico(new.trabalho_id, 'arquivo_entregue', new.nome_arquivo || ' (versão ' || new.versao || ')');
  end if;
  return new;
end $$;
create trigger hist_arquivo after insert or update on public.arquivos
  for each row execute function public.hist_arquivo();

create or replace function public.hist_nota() returns trigger language plpgsql as $$
begin
  if new.origem <> 'importacao' then
    perform public.registrar_historico(new.trabalho_id, 'nota_adicionada', left(new.texto, 140));
  end if;
  return new;
end $$;
create trigger hist_nota after insert on public.notas
  for each row execute function public.hist_nota();

-- -------------------------------------------------------------
-- Proteção de acesso (RLS): só a Carolle logada vê e mexe.
-- O agente usa a chave de serviço, que passa por cima dessa regra.
-- -------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['acesso_painel','clientes','trabalhos','mensagens','notas','arquivos','pagamentos',
                           'entregas','historico','rascunhos','pendencias_carolle','leads','tarefas',
                           'modelos_mensagem','templates_whatsapp','configuracoes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "somente_carolle" on public.%I for all to authenticated using (public.eh_carolle()) with check (public.eh_carolle())', t);
  end loop;
end $$;

-- -------------------------------------------------------------
-- Armazenamento de arquivos: pasta privada
-- -------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('arquivos', 'arquivos', false)
on conflict (id) do nothing;

create policy "arquivos_somente_carolle" on storage.objects for all to authenticated
  using (bucket_id = 'arquivos' and public.eh_carolle())
  with check (bucket_id = 'arquivos' and public.eh_carolle());

-- Tempo real para o painel se atualizar sozinho.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.mensagens, public.rascunhos, public.pendencias_carolle,
      public.trabalhos, public.arquivos, public.pagamentos, public.entregas;
  end if;
end $$;

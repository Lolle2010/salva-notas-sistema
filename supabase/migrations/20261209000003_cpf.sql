-- =============================================================
-- Sistema Salva-Notas · Migração 3 · CPF dos clientes
-- Necessário para autenticar os certificados de horas complementares.
-- Fica numa tabela separada, protegida, e aparece mascarado no painel.
-- =============================================================

-- Confere os dígitos verificadores do CPF.
create or replace function public.cpf_valido(p text)
returns boolean language plpgsql immutable as $$
declare
  d int[]; s int; r int; i int;
begin
  if p !~ '^[0-9]{11}$' or p ~ '^(.)\1{10}$' then
    return false;
  end if;
  d := regexp_split_to_array(p, '')::int[];
  s := 0; for i in 1..9 loop s := s + d[i] * (11 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  if r <> d[10] then return false; end if;
  s := 0; for i in 1..10 loop s := s + d[i] * (12 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  return r = d[11];
end $$;

create table public.clientes_cpf (
  cliente_id    uuid primary key references public.clientes(id) on delete cascade,
  cpf           text not null check (public.cpf_valido(cpf)), -- só os 11 números
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger clientes_cpf_atualizado before update on public.clientes_cpf
  for each row execute function public.tocar_atualizado_em();

-- Aceita CPF com pontos e traço e guarda só os números.
create or replace function public.clientes_cpf_limpar()
returns trigger language plpgsql as $$
begin
  new.cpf := regexp_replace(new.cpf, '[^0-9]', '', 'g');
  return new;
end $$;
create trigger clientes_cpf_limpa before insert or update on public.clientes_cpf
  for each row execute function public.clientes_cpf_limpar();

-- Histórico sem o número.
create or replace function public.hist_cpf() returns trigger language plpgsql as $$
begin
  insert into public.historico (cliente_id, evento, descricao)
  values (new.cliente_id, 'cpf_registrado', 'CPF registrado (final ' || right(new.cpf, 2) || ')');
  return new;
end $$;
create trigger hist_cpf after insert on public.clientes_cpf
  for each row execute function public.hist_cpf();

-- Versão mascarada para mostrar nas telas: ***.***.***-12
create view public.clientes_cpf_mascarado with (security_invoker = true) as
select cliente_id, '***.***.***-' || right(cpf, 2) as cpf_mascarado
from public.clientes_cpf;

alter table public.clientes_cpf enable row level security;
create policy "somente_carolle" on public.clientes_cpf for all to authenticated
  using (public.eh_carolle()) with check (public.eh_carolle());

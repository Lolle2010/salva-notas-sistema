-- =============================================================
-- Sistema Salva-Notas · Migração 5 · Permissões
-- Projetos novos do Supabase não liberam as tabelas para quem está logado.
-- Aqui liberamos só para "authenticated". Quem não está logado (anon) continua sem nada,
-- e o RLS (só a Carolle) continua valendo em cima disso.
-- =============================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

revoke all on all tables in schema public from anon;

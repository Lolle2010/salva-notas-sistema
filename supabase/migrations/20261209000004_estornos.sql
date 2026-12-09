-- =============================================================
-- Sistema Salva-Notas · Migração 4 · Estornos
-- Um estorno (dinheiro devolvido ao cliente) é um pagamento com valor negativo.
-- =============================================================
alter table public.pagamentos drop constraint pagamentos_valor_check;
alter table public.pagamentos drop constraint pagamentos_parte_check;
alter table public.pagamentos add constraint pagamentos_parte_check
  check (parte in ('entrada_50','final_50','integral','urgencia','estorno','outro'));
alter table public.pagamentos add constraint pagamentos_valor_check
  check ((parte = 'estorno' and valor < 0) or (parte <> 'estorno' and valor > 0));

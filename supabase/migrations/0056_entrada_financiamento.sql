-- 0056: entrada guardada no financiamento (base confiável para recalcular quando a compra muda).
alter table public.veiculo_financiamentos add column if not exists entrada numeric(14,2);
notify pgrst, 'reload schema';

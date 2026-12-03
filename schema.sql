-- =====================================================================
-- Ranking de Corrida — estrutura do banco (Supabase / Postgres)
--
-- Como ligar o app para o grupo inteiro ver o mesmo ranking:
-- 1. Crie um projeto novo em supabase.com, separado do Gastos de Casa.
-- 2. Cole ESTE arquivo no SQL Editor e clique em Run.
--    Pode rodar de novo sem perder dados (só cria o que ainda não existe).
-- 3. Em Authentication → Users, crie um e-mail e uma senha para cada pessoa.
--    Ou ligue o cadastro por e-mail, que o app também tem a tela "Criar conta".
-- 4. Em Project Settings → API, copie a Project URL e a chave anon
--    para o arquivo config.js
--
-- Cada pessoa só edita as próprias corridas. O ranking todo mundo vê.
-- O perfil (nome e cor) é criado pelo app no primeiro acesso.
-- =====================================================================

-- Pessoas que aparecem no ranking. O id é o mesmo do login.
create table if not exists perfis (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null check (char_length(trim(nome)) between 1 and 40),
  cor        text not null default '#ea580c',
  criado_em  timestamptz not null default now()
);

-- Uma linha por corrida.
create table if not exists corridas (
  id           uuid primary key default gen_random_uuid(),
  usuario_id   uuid not null default auth.uid() references perfis(id) on delete cascade,
  data         date not null,
  km           numeric(6,2) not null check (km > 0 and km <= 300),
  duracao_min  int check (duracao_min is null or duracao_min between 1 and 1440),
  nota         text check (nota is null or char_length(nota) <= 200),
  criado_em    timestamptz not null default now()
);
create index if not exists corridas_data_idx on corridas (data);
create index if not exists corridas_usuario_idx on corridas (usuario_id, data);

alter table perfis enable row level security;
alter table corridas enable row level security;

drop policy if exists "ler perfis" on perfis;
drop policy if exists "criar proprio perfil" on perfis;
drop policy if exists "editar proprio perfil" on perfis;
create policy "ler perfis" on perfis for select to authenticated using (true);
create policy "criar proprio perfil" on perfis for insert to authenticated with check (id = auth.uid());
create policy "editar proprio perfil" on perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "ler corridas" on corridas;
drop policy if exists "criar propria corrida" on corridas;
drop policy if exists "editar propria corrida" on corridas;
drop policy if exists "excluir propria corrida" on corridas;
create policy "ler corridas" on corridas for select to authenticated using (true);
create policy "criar propria corrida" on corridas for insert to authenticated with check (usuario_id = auth.uid());
create policy "editar propria corrida" on corridas for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy "excluir propria corrida" on corridas for delete to authenticated using (usuario_id = auth.uid());

revoke all on perfis from anon, public;
revoke all on corridas from anon, public;
grant select, insert, update on perfis to authenticated;
grant select, insert, update, delete on corridas to authenticated;

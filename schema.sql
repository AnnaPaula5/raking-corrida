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
-- A mensagem do dia: no Perfil, uma conta toca em "Esta conta publica a mensagem".
-- Só essa conta escreve. O texto do dia aparece no ranking para todo mundo.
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

-- Quem pode publicar a mensagem do dia. Só a primeira conta consegue entrar aqui.
create table if not exists admins (
  usuario_id  uuid primary key references auth.users(id) on delete cascade,
  criado_em   timestamptz not null default now()
);

-- Uma mensagem por dia.
create table if not exists mensagens (
  id          uuid primary key default gen_random_uuid(),
  data        date not null unique,
  texto       text not null check (char_length(trim(texto)) between 1 and 800),
  criado_por  uuid not null default auth.uid() references auth.users(id),
  criado_em   timestamptz not null default now()
);

alter table admins enable row level security;
alter table mensagens enable row level security;

drop policy if exists "ler admins" on admins;
drop policy if exists "primeira admin" on admins;
create policy "ler admins" on admins for select to authenticated using (true);
create policy "primeira admin" on admins for insert to authenticated
  with check (usuario_id = auth.uid() and not exists (select 1 from admins));

drop policy if exists "ler mensagens" on mensagens;
drop policy if exists "admin cria mensagem" on mensagens;
drop policy if exists "admin edita mensagem" on mensagens;
create policy "ler mensagens" on mensagens for select to authenticated using (true);
create policy "admin cria mensagem" on mensagens for insert to authenticated
  with check (criado_por = auth.uid() and exists (select 1 from admins a where a.usuario_id = auth.uid()));
create policy "admin edita mensagem" on mensagens for update to authenticated
  using (exists (select 1 from admins a where a.usuario_id = auth.uid()))
  with check (exists (select 1 from admins a where a.usuario_id = auth.uid()));

revoke all on perfis from anon, public;
revoke all on corridas from anon, public;
revoke all on admins from anon, public;
revoke all on mensagens from anon, public;
grant select, insert, update on perfis to authenticated;
grant select, insert, update, delete on corridas to authenticated;
grant select, insert on admins to authenticated;
grant select, insert, update on mensagens to authenticated;

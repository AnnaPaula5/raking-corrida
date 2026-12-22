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
  foto       text,
  criado_em  timestamptz not null default now()
);
alter table perfis add column if not exists foto text;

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

-- Quem pode publicar a mensagem do dia e lançar desafios. Até duas contas.
create table if not exists admins (
  usuario_id  uuid primary key references auth.users(id) on delete cascade,
  criado_em   timestamptz not null default now()
);

-- Uma mensagem por dia.
create table if not exists mensagens (
  id          uuid primary key default gen_random_uuid(),
  data        date not null unique,
  texto       text not null check (char_length(trim(texto)) between 1 and 800),
  criado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em   timestamptz not null default now()
);

alter table admins enable row level security;
alter table mensagens enable row level security;

drop policy if exists "ler admins" on admins;
drop policy if exists "primeira admin" on admins;
drop policy if exists "ate dois admins" on admins;
create policy "ler admins" on admins for select to authenticated using (true);
create policy "ate dois admins" on admins for insert to authenticated
  with check (usuario_id = auth.uid() and (select count(*) from admins) < 2);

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

-- Um desafio tem começo e fim. As corridas dele ficam guardadas quando ele encerra.
create table if not exists desafios (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null check (char_length(trim(nome)) between 1 and 60),
  inicio     date not null,
  fim        date not null,
  meta_km    numeric,
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em  timestamptz not null default now(),
  check (fim >= inicio)
);
alter table desafios add column if not exists meta_km numeric;
create table if not exists participacoes (
  desafio_id uuid not null references desafios(id) on delete cascade,
  usuario_id uuid not null references perfis(id) on delete cascade,
  criado_em  timestamptz not null default now(),
  primary key (desafio_id, usuario_id)
);
alter table corridas add column if not exists desafio_id uuid references desafios(id) on delete set null;

alter table desafios enable row level security;
alter table participacoes enable row level security;
drop policy if exists "ler desafios" on desafios;
drop policy if exists "admin cria desafio" on desafios;
create policy "ler desafios" on desafios for select to authenticated using (true);
create policy "admin cria desafio" on desafios for insert to authenticated
  with check (exists (select 1 from admins a where a.usuario_id = auth.uid()));
drop policy if exists "admin edita desafio" on desafios;
create policy "admin edita desafio" on desafios for update to authenticated
  using (exists (select 1 from admins a where a.usuario_id = auth.uid()))
  with check (exists (select 1 from admins a where a.usuario_id = auth.uid()));
drop policy if exists "ler participacoes" on participacoes;
drop policy if exists "entrar no desafio" on participacoes;
create policy "ler participacoes" on participacoes for select to authenticated using (true);
create policy "entrar no desafio" on participacoes for insert to authenticated
  with check (usuario_id = auth.uid() or exists (select 1 from admins a where a.usuario_id = auth.uid()));
drop policy if exists "sair do desafio" on participacoes;
create policy "sair do desafio" on participacoes for delete to authenticated
  using (usuario_id = auth.uid());
drop policy if exists "admin liga desafio" on corridas;
create policy "admin liga desafio" on corridas for update to authenticated
  using (exists (select 1 from admins a where a.usuario_id = auth.uid()))
  with check (exists (select 1 from admins a where a.usuario_id = auth.uid()));

revoke all on desafios from anon, public;
revoke all on participacoes from anon, public;
grant select, insert, update on desafios to authenticated;
grant select, insert, delete on participacoes to authenticated;

update desafios
set inicio = date '2026-11-20', fim = date '2026-12-20'
where nome = 'Propósitos';

insert into desafios (nome, inicio, fim, meta_km)
select 'Propósitos', date '2026-11-20', date '2026-12-20', 100
where not exists (
  select 1 from desafios where nome = 'Propósitos'
);

update desafios
set meta_km = 100
where nome = 'Propósitos' and meta_km is null;

insert into participacoes (desafio_id, usuario_id)
select d.id, p.id
from desafios d
cross join perfis p
where d.nome = 'Propósitos'
on conflict do nothing;

update corridas c
set desafio_id = null
from desafios d
where c.desafio_id = d.id
  and d.nome = 'Propósitos'
  and (c.data < date '2026-11-20' or c.data >= date '2026-12-21');

update corridas c
set desafio_id = d.id
from desafios d
where d.nome = 'Propósitos'
  and c.desafio_id is null
  and c.data >= date '2026-11-20'
  and c.data < date '2026-12-21';

-- =====================================================================
-- Hotel Litoral - Painel administrativo
-- Executar no SQL Editor do Supabase (ou `supabase db push`).
-- Idempotente: pode ser executado mais de uma vez.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------
-- Administradores
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Trigger genérico de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Contatos (tabela já existente, usada pelo formulário do site)
-- ---------------------------------------------------------------------
alter table public.contact add column if not exists created_at  timestamptz not null default now();
alter table public.contact add column if not exists status      text not null default 'new';
alter table public.contact add column if not exists replied_at  timestamptz;
alter table public.contact add column if not exists admin_notes text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'contact_status_check') then
    alter table public.contact
      add constraint contact_status_check check (status in ('new', 'replied', 'archived'));
  end if;
end $$;

alter table public.contact enable row level security;

-- O site (anon) só pode INSERIR. Antes desta migração, se o RLS estava
-- desligado, qualquer pessoa com a anon key podia LER todos os contatos.
drop policy if exists "Contact - INSERT (anonymous)" on public.contact; -- política antiga (check true)
drop policy if exists "public insert contact" on public.contact;
create policy "public insert contact" on public.contact
  for insert to anon, authenticated
  with check (status = 'new' and replied_at is null and admin_notes is null);

drop policy if exists "admins manage contact" on public.contact;
create policy "admins manage contact" on public.contact
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Histórico de respostas enviadas
create table if not exists public.contact_replies (
  id         bigint generated always as identity primary key,
  contact_id bigint not null references public.contact (id) on delete cascade,
  channel    text not null check (channel in ('email', 'whatsapp')),
  subject    text,
  message    text not null,
  sent_by    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists contact_replies_contact_idx on public.contact_replies (contact_id);

alter table public.contact_replies enable row level security;

drop policy if exists "admins manage contact_replies" on public.contact_replies;
create policy "admins manage contact_replies" on public.contact_replies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Quartos
-- ---------------------------------------------------------------------
create table if not exists public.rooms (
  id           bigint generated always as identity primary key,
  number       text not null unique,
  type         text not null check (type in ('single', 'duplo', 'triplo', 'quadruplo', 'quintuplo')),
  capacity     int not null check (capacity > 0),
  floor        int,
  nightly_rate numeric(10, 2) not null default 0 check (nightly_rate >= 0),
  status       text not null default 'active' check (status in ('active', 'maintenance', 'inactive')),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists rooms_updated_at on public.rooms;
create trigger rooms_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();

alter table public.rooms enable row level security;

drop policy if exists "admins manage rooms" on public.rooms;
create policy "admins manage rooms" on public.rooms
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Hospedagens / reservas
-- ---------------------------------------------------------------------
create table if not exists public.stays (
  id             bigint generated always as identity primary key,
  room_id        bigint not null references public.rooms (id) on delete restrict,
  contact_id     bigint references public.contact (id) on delete set null,
  guest_name     text not null,
  guest_email    text,
  guest_phone    text,
  guest_document text,
  guests_count   int not null default 1 check (guests_count > 0),
  check_in       date not null,
  check_out      date not null,
  status         text not null default 'reserved'
                 check (status in ('reserved', 'checked_in', 'checked_out', 'cancelled')),
  source         text not null default 'direct'
                 check (source in ('direct', 'whatsapp', 'site', 'booking', 'other')),
  total_amount   numeric(10, 2) not null default 0 check (total_amount >= 0),
  amount_paid    numeric(10, 2) not null default 0 check (amount_paid >= 0),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint stays_dates_check check (check_out > check_in)
);

-- Impede duas reservas ativas no mesmo quarto em datas sobrepostas
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'stays_no_overlap') then
    alter table public.stays add constraint stays_no_overlap
      exclude using gist (room_id with =, daterange(check_in, check_out, '[)') with &&)
      where (status in ('reserved', 'checked_in'));
  end if;
end $$;

create index if not exists stays_dates_idx on public.stays (check_in, check_out);
create index if not exists stays_status_idx on public.stays (status);

drop trigger if exists stays_updated_at on public.stays;
create trigger stays_updated_at before update on public.stays
  for each row execute function public.set_updated_at();

alter table public.stays enable row level security;

drop policy if exists "admins manage stays" on public.stays;
create policy "admins manage stays" on public.stays
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Endurecimento: o visitante anônimo só pode INSERIR contatos
-- (RLS já bloqueia o resto; isto também tira as tabelas do schema GraphQL público)
-- ---------------------------------------------------------------------
revoke all on public.admins, public.contact_replies, public.rooms, public.stays from anon;
revoke all on public.contact from anon;
grant insert on public.contact to anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- Dados iniciais (opcional) - ajuste números, capacidades e tarifas
-- ---------------------------------------------------------------------
-- insert into public.rooms (number, type, capacity, floor, nightly_rate) values
--   ('101', 'single', 1, 1, 150), ('102', 'duplo', 2, 1, 220),
--   ('103', 'triplo', 3, 1, 290), ('201', 'quadruplo', 4, 2, 350),
--   ('202', 'quintuplo', 5, 2, 420)
-- on conflict (number) do nothing;

-- ---------------------------------------------------------------------
-- Dar acesso ao dono: crie o usuário em Authentication > Users e depois:
-- insert into public.admins (user_id)
--   select id from auth.users where email = 'dono@exemplo.com'
-- on conflict do nothing;
-- ---------------------------------------------------------------------

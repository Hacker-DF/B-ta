-- ============================================================================
-- bêta : base de données complète.
-- Sans risque à relancer : tout est « if not exists » ou « drop … if exists ».
-- SQL Editor → New query → coller tout → Run
-- ============================================================================

-- PROFILS
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists country text;
alter table public.profiles add column if not exists language text;
alter table public.profiles add column if not exists avatar_url text;

-- MESSAGES
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists messages_sender_idx on public.messages (sender_id);
create index if not exists messages_recipient_idx on public.messages (recipient_id);

-- PARAMÈTRES
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  show_online boolean not null default true,
  notifications_sound boolean not null default true,
  read_receipts boolean not null default true,
  show_photo boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.user_settings add column if not exists notifications_sound boolean not null default true;
alter table public.user_settings add column if not exists read_receipts boolean not null default true;
alter table public.user_settings add column if not exists show_photo boolean not null default true;

-- CONTACTS
create table if not exists public.contacts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  check (owner_id <> contact_id)
);

-- SÉCURITÉ (RLS) : chacun ne voit que ce qui le concerne
alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.user_settings enable row level security;
alter table public.contacts enable row level security;

drop policy if exists "profils lisibles par les connectés" on public.profiles;
create policy "profils lisibles par les connectés" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profil créé par soi-même" on public.profiles;
create policy "profil créé par soi-même" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profil modifié par soi-même" on public.profiles;
create policy "profil modifié par soi-même" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "messages visibles par leurs participants" on public.messages;
create policy "messages visibles par leurs participants" on public.messages
  for select to authenticated using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "envoi en son nom uniquement" on public.messages;
create policy "envoi en son nom uniquement" on public.messages
  for insert to authenticated with check (auth.uid() = sender_id);

drop policy if exists "paramètres lisibles par soi-même" on public.user_settings;
create policy "paramètres lisibles par soi-même" on public.user_settings
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "paramètres créés par soi-même" on public.user_settings;
create policy "paramètres créés par soi-même" on public.user_settings
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "paramètres modifiés par soi-même" on public.user_settings;
create policy "paramètres modifiés par soi-même" on public.user_settings
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "contacts visibles par leur propriétaire" on public.contacts;
create policy "contacts visibles par leur propriétaire" on public.contacts
  for select to authenticated using (auth.uid() = owner_id);

drop policy if exists "contact supprimé par son propriétaire" on public.contacts;
create policy "contact supprimé par son propriétaire" on public.contacts
  for delete to authenticated using (auth.uid() = owner_id);

-- FONCTION : ajouter un contact par e-mail.
-- Crée le lien dans les deux sens, pour que chacun voie l'autre dans ses discussions.
create or replace function public.add_contact_by_email(target_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  other uuid;
begin
  if me is null then
    raise exception 'Non connecté';
  end if;
  select id into other from public.profiles
    where lower(email) = lower(trim(target_email)) limit 1;
  if other is null then
    return 'not_found';
  end if;
  if other = me then
    return 'self';
  end if;
  insert into public.contacts (owner_id, contact_id)
    values (me, other), (other, me)
    on conflict do nothing;
  return 'ok';
end;
$$;

-- TEMPS RÉEL : les nouveaux messages sont envoyés à l'appli
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then
  null;
end $$;

-- Paramètres de la messagerie, par utilisateur.
-- À exécuter une fois dans Supabase : SQL Editor → New query → Run.
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  show_online boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

-- Chacun ne lit et ne modifie que ses propres paramètres.
create policy "paramètres lisibles par soi-même"
  on public.user_settings for select to authenticated
  using (auth.uid() = user_id);

create policy "paramètres créés par soi-même"
  on public.user_settings for insert to authenticated
  with check (auth.uid() = user_id);

create policy "paramètres modifiés par soi-même"
  on public.user_settings for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

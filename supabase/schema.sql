-- ============================================================================
-- Schéma de la base bêta (à exécuter une fois dans Supabase : SQL Editor → New query)
-- ============================================================================

-- Profils : une ligne par utilisateur connecté (créée à la fin de l'inscription).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null check (char_length(name) between 1 and 50),
  created_at timestamptz not null default now()
);

-- Messages : chaque message relie un expéditeur à un destinataire.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists messages_sender_idx on public.messages (sender_id);
create index if not exists messages_recipient_idx on public.messages (recipient_id);

-- Sécurité au niveau des lignes (RLS) : chacun ne voit que ce qui le concerne.
alter table public.profiles enable row level security;
alter table public.messages enable row level security;

-- Profils : les utilisateurs connectés peuvent lire les profils (pour retrouver un contact),
-- mais ne créent et ne modifient que le leur.
create policy "profils lisibles par les connectés"
  on public.profiles for select to authenticated using (true);

create policy "profil créé par soi-même"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

create policy "profil modifié par soi-même"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Messages : on ne voit que les messages envoyés ou reçus, et on n'envoie qu'en son nom.
create policy "messages visibles par leurs participants"
  on public.messages for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

create policy "envoi en son nom uniquement"
  on public.messages for insert to authenticated
  with check (auth.uid() = sender_id);

-- Temps réel : les nouveaux messages sont poussés vers les appareils connectés.
alter publication supabase_realtime add table public.messages;

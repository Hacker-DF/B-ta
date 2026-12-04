-- Champs du formulaire d'inscription, à exécuter une fois dans Supabase : SQL Editor → New query → Run.
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists country text,
  add column if not exists language text,
  add column if not exists avatar_url text;

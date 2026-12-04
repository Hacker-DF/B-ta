-- Accusés de lecture : date de lecture sur chaque message.
-- À exécuter une fois : SQL Editor → New query → Run.
alter table public.messages add column if not exists read_at timestamptz;

-- Le destinataire, et seulement lui, peut marquer un message comme lu.
drop policy if exists "destinataire marque comme lu" on public.messages;
create policy "destinataire marque comme lu" on public.messages
  for update to authenticated
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

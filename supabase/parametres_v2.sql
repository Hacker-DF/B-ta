-- Nouveaux réglages de la messagerie. À exécuter une fois : SQL Editor → New query → Run.
alter table public.user_settings
  add column if not exists notifications_sound boolean not null default true,
  add column if not exists read_receipts boolean not null default true,
  add column if not exists show_photo boolean not null default true;

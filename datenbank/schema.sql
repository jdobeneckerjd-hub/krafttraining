-- Krafttraining: Datenbank für Supabase. Einmal im SQL Editor ausführen (darf wiederholt werden).
-- Prinzip: Jede Zeile gehört einem Konto. Nur dieses Konto kann sie lesen oder schreiben.

create sequence if not exists public.datensatz_rev;

create table if not exists public.datensatz (
  konto_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) between 1 and 120),
  typ text not null check (length(typ) between 1 and 40),
  daten jsonb not null default '{}' check (pg_column_size(daten) < 100000),
  geaendert bigint not null,              -- Zeitpunkt der Änderung auf dem Gerät (ms)
  geloescht boolean not null default false,
  rev bigint not null default 0,          -- laufende Nummer für den Abgleich
  primary key (konto_id, id)
);
create index if not exists datensatz_rev_idx on public.datensatz (konto_id, rev);

-- Die neuere Änderung gewinnt; eine ältere wird still verworfen.
create or replace function public.datensatz_vorher() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.geaendert := least(new.geaendert, (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000);
  if tg_op = 'UPDATE' and new.geaendert < old.geaendert then
    return null;
  end if;
  new.rev := nextval('public.datensatz_rev');
  return new;
end $$;
revoke all on function public.datensatz_vorher() from public, anon, authenticated;

drop trigger if exists datensatz_vorher on public.datensatz;
create trigger datensatz_vorher before insert or update on public.datensatz
  for each row execute function public.datensatz_vorher();

-- Zugriffsregeln
alter table public.datensatz enable row level security;

drop policy if exists datensatz_lesen on public.datensatz;
create policy datensatz_lesen on public.datensatz for select to authenticated using (konto_id = (select auth.uid()));
drop policy if exists datensatz_anlegen on public.datensatz;
create policy datensatz_anlegen on public.datensatz for insert to authenticated with check (konto_id = (select auth.uid()));
drop policy if exists datensatz_aendern on public.datensatz;
create policy datensatz_aendern on public.datensatz for update to authenticated
  using (konto_id = (select auth.uid())) with check (konto_id = (select auth.uid()));

revoke all on public.datensatz from anon, authenticated;
revoke all on sequence public.datensatz_rev from anon, authenticated;
grant select, insert, update on public.datensatz to authenticated;   -- kein delete: Gelöschtes wird nur markiert

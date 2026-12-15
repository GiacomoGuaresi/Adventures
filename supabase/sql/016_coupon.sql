-- Adventures · 016 · I coupon e i cofanetti regalo
-- (docs/08-modello-dati.md, docs/06-roadmap.md step 37).
--
-- Smartbox, Wonderbox, carte regalo, ingressi: esperienze già pagate da
-- prenotare prima che scadano. Prima stavano in Projects come attività del
-- gruppo "Wonderbox/Coupon", con la scadenza scritta nel titolo; qui la
-- scadenza è una data vera. Quando si usa, si segna il giorno e, se c'è,
-- il trekking o l'avventura in cui è stato usato.
--
-- Si applica a mano, dalla cartella di Grocery già collegata:
--   supabase db query --linked -f ../Adventures/supabase/sql/016_coupon.sql
-- Rilanciabile.

create table if not exists adventures.coupon (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (btrim(nome) <> ''),
  fornitore      text check (fornitore is null or btrim(fornitore) <> ''),
  -- Vuota per le carte che non scadono.
  scadenza       date,
  -- Markdown, link compresi.
  note           text,
  usato_il       date,
  -- Se l'attività si elimina, il coupon resta usato ma senza collegamento.
  attivita_id    uuid references adventures.attivita (id) on delete set null,
  creato_il      timestamptz not null default now(),
  modificato_il  timestamptz not null default now()
);

alter table adventures.coupon
  drop constraint if exists coupon_attivita_solo_usato;

alter table adventures.coupon
  add constraint coupon_attivita_solo_usato
  check (attivita_id is null or usato_il is not null);

create index if not exists coupon_attivita_id on adventures.coupon (attivita_id);

-- `modificato_il` lo tiene il database, con la funzione di `attivita` (002).
drop trigger if exists segna_modifica on adventures.coupon;
create trigger segna_modifica
  before update on adventures.coupon
  for each row execute function adventures.segna_modifica();

-- Permessi ----------------------------------------------------------------------
-- Come per `attivita`: solo la sessione aperta con la passphrase, mai `anon`
-- (docs/04-sicurezza.md).

alter table adventures.coupon enable row level security;

revoke all on adventures.coupon from public, anon;
grant select, insert, update, delete on adventures.coupon to authenticated;

drop policy if exists coupon_authenticated on adventures.coupon;
create policy coupon_authenticated on adventures.coupon
  for all to authenticated
  using (true)
  with check (true);

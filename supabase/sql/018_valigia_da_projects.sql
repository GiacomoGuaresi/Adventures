-- Adventures · 018 · La Valigia arriva da Projects
-- (docs/08-modello-dati.md, docs/06-roadmap.md step 38).
--
-- Le tre tabelle e le due funzioni si spostano dallo schema `projects` ad
-- `adventures`. Non è una copia: righe, vincoli, RLS, permessi, trigger e tempo
-- reale (`supabase_realtime`) seguono le tabelle da soli. Le tabelle sono nate
-- negli script 005, 010, 011, 014 e 015 di Projects, che non vanno rilanciati.
--
-- Dopo averlo eseguito la Valigia di Projects non funziona più: si pubblicano
-- subito le versioni nuove delle due app.
--
-- Si applica a mano, dalla cartella di Grocery collegata al progetto:
--   supabase db query --linked -f ../Adventures/supabase/sql/018_valigia_da_projects.sql
-- Rilanciabile.

begin;

do $$
declare
  nome text;
begin
  foreach nome in array array['valigia', 'valigia_spunte', 'valigia_extra'] loop
    if to_regclass('projects.' || nome) is not null and to_regclass('adventures.' || nome) is null then
      execute format('alter table projects.%I set schema adventures', nome);
    end if;
  end loop;

  foreach nome in array array['prima_di_salvare_valigia', 'nuova_valigia'] loop
    if to_regprocedure('projects.' || nome || '()') is not null
       and to_regprocedure('adventures.' || nome || '()') is null then
      execute format('alter function projects.%I() set schema adventures', nome);
    end if;
  end loop;
end;
$$;

-- Il corpo cita lo schema, quindi questa va riscritta.
/** "Nuova valigia": toglie spunte e voci aggiunte, torna alla scelta del viaggio, alla stagione di oggi e a nessun luogo. */
create or replace function adventures.nuova_valigia() returns void
language sql
security invoker
set search_path = ''
as $$
  delete from adventures.valigia_spunte where true;
  delete from adventures.valigia_extra where true;
  update adventures.valigia set in_lista = false, stagione = null, luogo = null, lat = null, lon = null where id;
$$;

revoke execute on function adventures.nuova_valigia() from public, anon;
grant execute on function adventures.nuova_valigia() to authenticated;

commit;

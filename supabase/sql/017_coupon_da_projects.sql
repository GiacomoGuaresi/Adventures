-- Adventures · 017 · I coupon che stavano in Projects
-- (docs/06-roadmap.md step 37).
--
-- Copia in `adventures.coupon` le attività ancora aperte del gruppo
-- "Wonderbox/Coupon" di Projects. La scadenza era un tag nel titolo,
-- `<SCADENZA gg/mm/aa>` o `<SCADENZA gg/mm/aaaa>`: diventa la colonna
-- `scadenza` (anno a due cifre = 2000+, come `leggiGiorno` in Projects) e i
-- tag spariscono dal nome. Projects non si tocca: le righe di là si cancellano a
-- mano dopo aver controllato.
--
-- Si applica a mano dopo 016, dalla cartella di Grocery già collegata:
--   supabase db query --linked -f ../Adventures/supabase/sql/017_coupon_da_projects.sql
-- Rilanciabile: un coupon con lo stesso nome non si copia due volte.

with letti as (
  select
    -- Il nome senza i tag (`<scadenza …>`, `<regalo>`…) e senza spazi doppi.
    btrim(regexp_replace(regexp_replace(a.titolo, '<[^<>]*>', '', 'g'), '\s+', ' ', 'g')) as nome,
    regexp_match(a.titolo, '<\s*SCADENZA\s+(\d{1,2})/(\d{1,2})/(\d{2}|\d{4})\s*>', 'i') as pezzi
  from projects.attivita a
  where a.progetto = 'Wonderbox/Coupon'
    and a.eliminata_il is null
    and a.stato <> 'completo'
),
pronti as (
  select
    nome,
    case
      when pezzi is null then null
      else make_date(
        case when length(pezzi[3]) = 2 then 2000 + pezzi[3]::int else pezzi[3]::int end,
        pezzi[2]::int,
        pezzi[1]::int
      )
    end as scadenza
  from letti
  where nome <> ''
)
insert into adventures.coupon (nome, scadenza)
select p.nome, p.scadenza
from pronti p
where not exists (select 1 from adventures.coupon c where lower(c.nome) = lower(p.nome));

select nome, scadenza from adventures.coupon order by scadenza nulls last, nome;

# 08 · Modello dati

> Prima stesura: è il modello **di arrivo**. Le tabelle e le colonne si aggiungono un po' alla volta, con uno script `supabase/sql/NNN_*.sql` per ogni step della [roadmap](06-roadmap.md) che ne ha bisogno.

Tutto sta nello schema Postgres `adventures`, con nomi in italiano come nelle altre app.

## `adventures.attivita`

| Colonna | Tipo | Vincoli e note |
|---|---|---|
| `id` | `uuid` | chiave, `gen_random_uuid()` |
| `tipo` | `text` | `trekking` (default) o `avventura` |
| `nome` | `text` | obbligatorio, non vuoto |
| `luogo_nome` | `text` | facoltativo; vuoto se il luogo è inserito come coordinate |
| `lat` | `double precision` | facoltativo, tra −90 e 90 |
| `lon` | `double precision` | facoltativo, tra −180 e 180; `lat` e `lon` sono entrambi presenti o entrambi vuoti |
| `link` | `text[]` | uno o più indirizzi, default `{}` |
| `dislivello` | `integer` | metri, `> 0`, facoltativo; sempre vuoto per le avventure |
| `durata_ore` | `numeric(3,1)` | `> 0`, solo multipli di 0.5, facoltativo; sempre vuoto per le avventure |
| `viaggio_minuti` | `integer` | tempo di viaggio in auto da casa, `>= 0`, facoltativo |
| `viaggio_manuale` | `boolean` | `true` se il tempo di viaggio è stato scritto a mano: il ricalcolo non lo tocca |
| `note` | `text` | Markdown, facoltativo |
| `stagioni` | `text[]` | quando fare un'avventura: `primavera`, `estate`, `autunno`, `inverno`; default `{}`, cioè tutto l'anno; sempre vuoto per i trekking |
| `completato` | `boolean` | default `false` |
| `completato_il` | `date` | il giorno del giro; vuoto per i completati di prima del completamento |
| `fatto_dislivello` | `integer` | metri veri, `> 0`, facoltativo; solo trekking |
| `fatto_km` | `numeric(5,1)` | km veri, `> 0`, facoltativo; solo trekking |
| `fatto_quota_max` | `integer` | metri, `> 0`, facoltativo; solo trekking |
| `fatto_durata_minuti` | `integer` | durata vera in minuti, `> 0`, facoltativa; solo trekking |
| `creato_il` | `timestamptz` | default `now()` |
| `modificato_il` | `timestamptz` | aggiornato da trigger |

Regole nel database:
- un'avventura non ha `dislivello` né `durata_ore` (vincolo `attivita_avventura_senza_numeri`) né i numeri `fatto_*` (`attivita_avventura_senza_fatto`);
- `stagioni` contiene solo le quattro stagioni (`attivita_stagioni_valide`) ed è vuoto per i trekking (`attivita_stagioni_solo_avventure`);
- data e numeri veri ci sono solo da completato (`attivita_fatto_solo_completato`): "Togli completato" li azzera;
- se cambiano `lat` o `lon` e `viaggio_manuale` è `false`, un trigger svuota `viaggio_minuti`, così il tempo verrà ricalcolato;
- se si svuota `viaggio_minuti`, `viaggio_manuale` torna `false`.

Il ricalcolo usa questa condizione: `lat` presente, `viaggio_minuti` vuoto, `viaggio_manuale` falso.

Se il percorso risulta impossibile, l'app svuota `luogo_nome`, `lat` e `lon`: il trekking esce così dalla condizione di ricalcolo, senza bisogno di colonne in più.

La **distanza in linea d'aria** non si salva: si calcola nel browser. Lo stesso vale per catena, timbri, traguardi e statistiche: si ricavano da `completato_il` e dai numeri `fatto_*`.

## `adventures.coupon`

Coupon, cofanetti regalo, carte regalo e ingressi già pagati, da usare prima che scadano ([02](02-funzionalita.md#coupon-e-cofanetti)).

| Colonna | Tipo | Vincoli e note |
|---|---|---|
| `id` | `uuid` | chiave, `gen_random_uuid()` |
| `nome` | `text` | obbligatorio, non vuoto |
| `fornitore` | `text` | facoltativo, non vuoto (Smartbox, Wonderbox…) |
| `scadenza` | `date` | facoltativa: vuota per quelli che non scadono |
| `note` | `text` | Markdown, facoltativo: codice, link per prenotare, condizioni |
| `usato_il` | `date` | il giorno in cui è stato usato; vuoto finché è da usare |
| `attivita_id` | `uuid` | facoltativo, riferimento ad `attivita.id`, `on delete set null`: il giro in cui è stato usato |
| `creato_il` | `timestamptz` | default `now()` |
| `modificato_il` | `timestamptz` | aggiornato da trigger |

Regole nel database:
- `attivita_id` c'è solo da usato (`coupon_attivita_solo_usato`): "Togli usato" azzera tutti e due;
- eliminando un'attività i suoi coupon restano usati, senza collegamento.

Quanto manca alla scadenza e il pallino nel menu si calcolano nel browser.

## `adventures.valigia`, `adventures.valigia_spunte` e `adventures.valigia_extra`

La valigia condivisa tra i telefoni ([09](09-interfaccia.md#valigia)). Le voci stanno nel codice (`src/dominio/valigia.ts`); qui solo il viaggio scelto e le caselle spuntate. Le voci aggiunte a mano per un viaggio stanno in `valigia_extra`. Le tabelle sono nate in Projects (script 005, 010, 011, 014 e 015 di là) e si sono spostate qui con `018_valigia_da_projects.sql`.

`valigia`: **una riga sola** (creata dallo script), si legge e si modifica soltanto.

| Campo | Tipo | Vincoli / default | Note |
|---|---|---|---|
| id | boolean | PK, default `true`, sempre `true` | garantisce la riga unica |
| giorni | smallint | 1–30, default 7 | |
| tipi | text[] | NOT NULL, default `{}` | `mare`, `montagna`, `rifugio`, `citta`, `campeggio`; l'app ignora quelli che non conosce |
| stagione | text | `primavera`, `estate`, `autunno`, `inverno` o NULL | NULL finché nessuno la sceglie: l'app usa la stagione di oggi |
| opzioni | text[] | NOT NULL, default `{}` | le risposte accese del wizard: `bagno`, `escursioni`, `estero`, `auto`, `aereo`, `treno`, `cucina`, `elegante`, `sci`; l'app ignora quelle che non conosce. "Nuova valigia" le lascia |
| luogo | text | 1–120 caratteri o NULL | dove si va, il nome scelto dalla ricerca di Open-Meteo; serve solo per il meteo. "Nuova valigia" lo svuota |
| lat, lon | double precision | −90…90, −180…180 o NULL | le coordinate del luogo; `luogo`, `lat` e `lon` sono o tutti pieni o tutti NULL |
| in_lista | boolean | NOT NULL, default `false` | passo del wizard: `false` scelta del viaggio, `true` lista |
| modificata_il | timestamptz | trigger | |

`valigia_spunte`: una riga per **casella spuntata**; spuntare inserisce, togliere la spunta elimina, così due telefoni che spuntano insieme non si sovrascrivono.

| Campo | Tipo | Vincoli / default | Note |
|---|---|---|---|
| chiave | text | PK, `^[a-z0-9-]+(_[ja])?$` | l'id della voce per le comuni, `id_j` / `id_a` per Jack e Ale (`extra-<id>` per le voci aggiunte); l'app ignora quelle di voci che non ci sono più |
| presa_il | timestamptz | default `now()` | |

`valigia_extra`: una riga per **voce aggiunta a mano**, valida solo per questa valigia: "Nuova valigia" le cancella. Si aggiunge e si toglie, non si modifica; togliendola l'app toglie anche le sue spunte.

| Campo | Tipo | Vincoli / default | Note |
|---|---|---|---|
| id | bigint | PK, identity | nelle spunte diventa `extra-<id>` |
| etichetta | text | 1–80 caratteri, senza spazi in testa e in coda | |
| di | text | `entrambi`, `jack`, `ale`, `comune`; default `entrambi` | di chi è, come le voci del catalogo |
| creata_il | timestamptz | default `now()` | |

Le tre tabelle sono nella pubblicazione **`supabase_realtime`**: i telefoni aperti ricevono subito spunte, voci aggiunte e cambi di viaggio.

`adventures.nuova_valigia()` toglie le spunte, cancella le voci aggiunte e riporta la valigia alla scelta del viaggio, con la stagione di oggi e senza luogo, in una sola chiamata. `security invoker`, eseguibile solo da `authenticated`.

## `adventures.impostazioni`

Una sola riga.

| Colonna | Tipo | Note |
|---|---|---|
| `id` | `boolean` | chiave, sempre `true`: impedisce una seconda riga |
| `casa_lat` | `double precision` | inserita a mano dal SQL Editor |
| `casa_lon` | `double precision` | inserita a mano dal SQL Editor |

Lo script crea la tabella vuota; i valori non vanno nel repository ([04](04-sicurezza.md)).

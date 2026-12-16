import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Menu, Plus, X } from 'lucide-react'
import { daUsarePresto, fornitori, usatiIn } from '../dominio/coupon'
import { oggi } from '../dominio/completamento'
import { percorsi } from '../dati'
import { delTipo, quantiCompletati, visibili } from '../dominio/elenco'
import {
  CHIAVI_FILTRI,
  CHIAVI_PER_TIPO,
  FILTRI_VUOTI,
  type Filtri as ValoriFiltri,
  conChiavi,
  filtra,
  quantiFiltri,
  soloChiavi,
} from '../dominio/filtri'
import { ORDINAMENTO_INIZIALE, ordina, tocca, type Ordinamento } from '../dominio/ordinamento'
import { mancanti } from '../dominio/percorsi'
import { cerca } from '../dominio/ricerca'
import { nellaStagione, stagioneCorrente, type Stagione } from '../dominio/stagioni'
import { TESTI } from '../dominio/tipo'
import type { Attivita, CampiAttivita, Coupon, Tipo } from '../dominio/tipi'
import { Avviso } from './Avviso'
import { BarraMappa } from './BarraMappa'
import { Conferma } from './Conferma'
import { ModaleDettagli } from './ModaleDettagli'
import { Elenco } from './Elenco'
import { EtichettaNuovo, NUOVO, useTipoAlterno } from './EtichettaNuovo'
import { Installa } from './Installa'
import { BarraElenco } from './Filtri'
import { MenuLaterale } from './MenuLaterale'
import { Pallino } from './Pallino'
import { ModaleAttivita } from './ModaleAttivita'
import { ModaleCompletamento } from './ModaleCompletamento'
import { ModaleCoupon } from './ModaleCoupon'
import { ModaleUsato } from './ModaleUsato'
import { PaginaCoupon } from './PaginaCoupon'
import { PaginaValigia } from './PaginaValigia'
import { PaginaCatena } from './catena/PaginaCatena'
import { PaginaPassaporto } from './passaporto/PaginaPassaporto'
import { PaginaStatistiche } from './PaginaStatistiche'
import { useInterruttore } from './preferenze'
import { useCasa } from './useCasa'
import { indirizzi, tipoDellaRotta, useRotta } from './rotta'
import { installa, useInstallazione } from './installazione'
import { useAttivita } from './useAttivita'
import { useCoupon } from './useCoupon'
import { VISTE_CATENA, VISTI_TIMBRI, useDaVedere } from './visti'
import { montagne } from '../dominio/catena'
import { pagine } from '../dominio/timbri'

// Leaflet pesa: si carica a parte, così l'intestazione compare subito anche
// con la rete del telefono in montagna, e chi apre l'Elenco non lo scarica.
const Mappa = lazy(async () => ({ default: (await import('./Mappa')).Mappa }))

/**
 * Il testo condiviso verso l'app (docs/02-funzionalita.md): con la PWA
 * installata su Android il menu "Condividi" la apre con titolo, testo e link
 * nei parametri dell'URL (`share_target` nel manifest, vite.config.ts). Si legge
 * una volta sola, all'avvio, e si toglie dall'URL, così un refresh non riapre il
 * form. Se serve la passphrase, aspetta qui che si entri.
 */
const condivisa = leggiCondivisione()

function leggiCondivisione(): string | null {
  if (typeof window === 'undefined') return null
  const parametri = new URLSearchParams(window.location.search)
  const testo = ['titolo', 'testo', 'link']
    .map((nome) => parametri.get(nome)?.trim() ?? '')
    .filter((parte) => parte !== '')
    .join(' ')
  if (parametri.has('titolo') || parametri.has('testo') || parametri.has('link'))
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  return testo === '' ? null : testo
}

/**
 * Il guscio dell'app, come Grocery e Projects (docs/09-interfaccia.md):
 * intestazione blu montagna da bordo a bordo con ☰ a sinistra e + a destra,
 * menu laterale, contenuto largo al massimo 1200px. Da 1024px il menu è una
 * colonna fissa e ☰ sparisce.
 */
export function App() {
  const rotta = useRotta()
  /** La Mappa è la pagina principale e prende tutto lo spazio sotto l'intestazione. */
  const suMappa = rotta === 'mappa'
  /** Anche la Catena prende tutto lo spazio: si guarda soprattutto dal telefono. */
  const aTuttaPagina = suMappa || rotta === 'catena'
  /** Installa e Valigia non aspettano l'elenco delle attività, né il suo errore. */
  const conAttivita = rotta !== 'installa' && rotta !== 'valigia'
  /** Il tipo dell'elenco che si guarda: `null` sulla Mappa e su Installa. */
  const tipoPagina = tipoDellaRotta(rotta)
  const [menuAperto, setMenuAperto] = useState(false)
  /** Il form di un'attività nuova, aperto su un tipo: poi nel form si può cambiare. */
  const [nuovo, setNuovo] = useState<Tipo | null>(condivisa ? 'trekking' : null)
  /** Il testo arrivato da "Condividi": vale solo per il primo form, quello che apre. */
  const [condiviso, setCondiviso] = useState(condivisa)
  /** "Aggiungi la prima" in un elenco vuoto apre il tipo di quell'elenco. */
  const apriNuovo = () => setNuovo(tipoPagina ?? 'trekking')
  /** Il "+" alterna le due scritte e apre il form su quella che si legge in quel momento. */
  const tipoProposto = useTipoAlterno(tipoPagina ?? 'trekking')
  const apriProposto = () => setNuovo(tipoProposto)
  /** Sulla Mappa trekking e avventure stanno insieme: qui si sceglie se vederne uno solo. */
  const [tipoMappa, setTipoMappa] = useState<Tipo | null>(null)
  /** L'attività che si sta modificando, e quella che si sta eliminando. */
  const [daModificare, setDaModificare] = useState<Attivita | null>(null)
  const [daEliminare, setDaEliminare] = useState<Attivita | null>(null)
  /**
   * L'attività di cui si guardano i dettagli, per id: si rilegge dall'elenco,
   * così dopo una modifica o un completato mostra i dati nuovi. Mentre si
   * modifica resta sotto, e alla chiusura del form ricompare.
   */
  const [inDettaglio, setInDettaglio] = useState<string | null>(null)
  const [erroreEliminazione, setErroreEliminazione] = useState<string | null>(null)
  /**
   * Il completamento (docs/02-funzionalita.md): segnare apre il flusso con i
   * dati del giro e la cerimonia; togliere chiede conferma, perché perde la
   * data e i numeri veri.
   */
  const [daCompletare, setDaCompletare] = useState<string | null>(null)
  const [daScompletare, setDaScompletare] = useState<Attivita | null>(null)
  /** L'errore del togli completato: l'elenco resta com'era. */
  const [erroreCompletato, setErroreCompletato] = useState<string | null>(null)
  const [mostraCompletati, setMostraCompletati] = useInterruttore('completati', false)
  const [ricerca, setRicerca] = useState('')
  const [ordinamento, setOrdinamento] = useState<Ordinamento>(ORDINAMENTO_INIZIALE)
  const [filtri, setFiltri] = useState<ValoriFiltri>(FILTRI_VUOTI)
  /** La stagione delle avventure: all'apertura quella corrente (docs/02-funzionalita.md). */
  const [stagione, setStagione] = useState<Stagione | null>(() => stagioneCorrente())
  const chiudiMenu = useCallback(() => setMenuAperto(false), [])
  const { stato, ricarica, crea, aggiorna, segnaCompletato, elimina, calcolaViaggi, luoghiTolti, chiudiLuoghiTolti } =
    useAttivita()
  const casa = useCasa()
  /** L'errore di un salvataggio della Valigia, in un avviso che sparisce da solo. */
  const [avviso, setAvviso] = useState<string | null>(null)
  const chiudiAvviso = useCallback(() => setAvviso(null), [])
  const couponApp = useCoupon()
  const statoCoupon = couponApp.stato
  /** I coupon (docs/02-funzionalita.md): il form, l'uso, il togli usato e l'eliminazione. */
  const [nuovoCoupon, setNuovoCoupon] = useState(false)
  const [couponDaModificare, setCouponDaModificare] = useState<Coupon | null>(null)
  const [couponDaUsare, setCouponDaUsare] = useState<Coupon | null>(null)
  const [couponDaTogliere, setCouponDaTogliere] = useState<Coupon | null>(null)
  const [couponDaEliminare, setCouponDaEliminare] = useState<Coupon | null>(null)
  const [erroreCoupon, setErroreCoupon] = useState<string | null>(null)
  const statoInstallazione = useInstallazione()
  /** Quanti tempi di viaggio mancano all'apertura: se più di zero compare il popup. */
  const [daRicalcolare, setDaRicalcolare] = useState(0)
  const ricalcoloChiesto = useRef(false)

  // Il popup "Ricalcola percorsi mancanti" (docs/02-funzionalita.md): una volta
  // per apertura, appena ci sono l'elenco e casa, solo se il calcolo è acceso.
  useEffect(() => {
    if (ricalcoloChiesto.current || stato.fase !== 'pronto' || !casa || !percorsi()) return
    ricalcoloChiesto.current = true
    setDaRicalcolare(mancanti(stato.attivita).length)
  }, [stato, casa])

  /**
   * Dopo ogni salvataggio si calcola il tempo dell'attività appena salvata e di
   * quelle a cui ancora manca, in sottofondo: il form si chiude subito.
   */
  const conViaggi = (salva: (campi: CampiAttivita) => Promise<Attivita>) => async (campi: CampiAttivita) => {
    const salvato = await salva(campi)
    if (casa) void calcolaViaggi(casa)
    return salvato
  }

  /**
   * Il tipo che si vede ora e i filtri che gli servono (docs/02-funzionalita.md):
   * sulle avventure dislivello e durata non contano e non compaiono, ma restano
   * accesi per quando si torna ai trekking.
   */
  const tipoVisto = suMappa ? tipoMappa : tipoPagina
  const chiavi = tipoVisto ? CHIAVI_PER_TIPO[tipoVisto] : CHIAVI_FILTRI
  const filtriVisti = soloChiavi(filtri, chiavi)
  const cambiaFiltri = (nuovi: ValoriFiltri) => setFiltri((prima) => conChiavi(prima, nuovi, chiavi))

  /** Quelle del tipo che si guarda: tutte, sulla Mappa senza una scelta. */
  const delTipoVisto = (tutte: readonly Attivita[]) => (tipoVisto ? delTipo(tutte, tipoVisto) : [...tutte])

  /** La stagione conta dove ci sono avventure: non nell'elenco dei trekking né sulla mappa coi soli trekking. */
  const filtroStagione = tipoVisto === 'trekking' ? undefined : { valore: stagione, onCambia: setStagione }

  /** Quelle da mostrare, con le stesse regole per gli elenchi e per la mappa. */
  const daMostrare = (tutte: readonly Attivita[]) =>
    filtra(cerca(visibili(delTipoVisto(tutte), mostraCompletati), ricerca), filtriVisti, casa).filter(
      (a) => !filtroStagione || nellaStagione(a, stagione),
    )

  /** Per l'avviso dei doppioni contano tutti, completati compresi. */
  const esistenti = stato.fase === 'pronto' ? stato.attivita : []
  const dettaglio = esistenti.find((t) => t.id === inDettaglio) ?? null

  /**
   * Le cime e i timbri che compariranno alla prossima visita: il pallino rosso
   * nel menu e sul ☰ (docs/09-interfaccia.md), finché non si apre la pagina.
   */
  const idCime = useMemo(() => montagne(esistenti).map((m) => m.id), [esistenti])
  const idTimbri = useMemo(() => pagine(esistenti, casa).flatMap((p) => p.timbri.map((t) => t.id)), [esistenti, casa])
  /** I coupon tutti insieme, anche fuori dalla loro pagina. */
  const tuttiCoupon = statoCoupon.fase === 'pronto' ? statoCoupon.coupon : []
  const avvisi = {
    catena: useDaVedere(VISTE_CATENA, idCime),
    passaporto: useDaVedere(VISTI_TIMBRI, idTimbri),
    /** Scaduti o in scadenza entro un mese: il pallino resta finché non si usano. */
    coupon: daUsarePresto(tuttiCoupon, oggi()),
  }
  const quantiAvvisi = avvisi.catena + avvisi.passaporto + avvisi.coupon

  const apriDettagli = (t: Attivita) => setInDettaglio(t.id)

  const completando = esistenti.find((t) => t.id === daCompletare) ?? null

  const cambiaCompletato = (t: Attivita) => {
    setErroreCompletato(null)
    if (t.completato) setDaScompletare(t)
    else setDaCompletare(t.id)
  }

  const confermaScompletato = async () => {
    if (!daScompletare) return
    setErroreCompletato(null)
    try {
      await segnaCompletato(daScompletare.id, null)
      setDaScompletare(null)
    } catch (e) {
      setErroreCompletato((e as Error).message)
    }
  }

  const cambiaUsato = (c: Coupon) => {
    setErroreCoupon(null)
    if (c.usato_il !== null) setCouponDaTogliere(c)
    else setCouponDaUsare(c)
  }

  const confermaTogliUsato = async () => {
    if (!couponDaTogliere) return
    setErroreCoupon(null)
    try {
      await couponApp.segnaUsato(couponDaTogliere.id, null)
      setCouponDaTogliere(null)
    } catch (e) {
      setErroreCoupon((e as Error).message)
    }
  }

  const confermaEliminaCoupon = async () => {
    if (!couponDaEliminare) return
    setErroreCoupon(null)
    try {
      await couponApp.elimina(couponDaEliminare.id)
      setCouponDaEliminare(null)
    } catch (e) {
      setErroreCoupon((e as Error).message)
    }
  }

  const chiudiEliminazione = () => {
    setDaEliminare(null)
    setErroreEliminazione(null)
  }

  const confermaEliminazione = async () => {
    if (!daEliminare) return
    setErroreEliminazione(null)
    try {
      await elimina(daEliminare.id)
      couponApp.staccaAttivita(daEliminare.id)
      setDaEliminare(null)
    } catch (e) {
      setErroreEliminazione((e as Error).message)
    }
  }

  return (
    <div
      className={`sfondo-montagna flex flex-col lg:grid ${aTuttaPagina ? 'h-dvh' : 'min-h-dvh'} lg:grid-cols-[256px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]`}
    >
      <header className="sticky top-0 z-1 flex items-center gap-1 border-b border-montagna-scura bg-montagna pt-[env(safe-area-inset-top)] pr-2 pl-1 text-panna lg:col-span-full lg:min-h-11 lg:pl-3">
        <button
          className="relative grid size-11 place-items-center rounded-[11px] active:bg-montagna-scura lg:hidden"
          type="button"
          aria-label={quantiAvvisi > 0 ? `Apri il menu: ${quantiAvvisi} novità da vedere` : 'Apri il menu'}
          aria-expanded={menuAperto}
          aria-controls="menu"
          onClick={() => setMenuAperto(true)}
        >
          <Menu className="size-[22px]" aria-hidden="true" />
          {quantiAvvisi > 0 && <Pallino numero={quantiAvvisi} className="absolute top-1 right-0.5" />}
        </button>
        <Compass className="size-[22px] shrink-0 text-sole" aria-hidden="true" />
        <h1 className="ml-1 text-lg font-semibold tracking-[0.01em]">Adventures</h1>
        {/* Sui coupon il "+" fa un coupon: lì un trekking non c'entra. */}
        <button
          className="ml-auto flex min-h-9 items-center gap-1.5 rounded-[11px] px-2.5 font-semibold hover:bg-montagna-scura active:bg-montagna-scura"
          type="button"
          aria-label={rotta === 'coupon' ? 'Nuovo coupon' : NUOVO}
          onClick={rotta === 'coupon' ? () => setNuovoCoupon(true) : apriProposto}
        >
          <Plus className="size-[22px] shrink-0" aria-hidden="true" />
          {rotta === 'coupon' ? (
            <span className="max-[359px]:hidden" aria-hidden="true">
              Nuovo coupon
            </span>
          ) : (
            <EtichettaNuovo tipo={tipoProposto} className="max-[359px]:hidden" />
          )}
        </button>
      </header>
      <MenuLaterale
        aperto={menuAperto}
        corrente={rotta}
        avvisi={avvisi}
        onChiudi={chiudiMenu}
        tipoNuovo={tipoProposto}
        onNuovo={() => {
          setMenuAperto(false)
          apriProposto()
        }}
        onInstalla={
          statoInstallazione === 'installata'
            ? undefined
            : () => {
                setMenuAperto(false)
                // Dove il browser ha dato il suo prompt basta un tocco; dove no,
                // si aprono le istruzioni.
                if (statoInstallazione === 'pronta') void installa()
                else window.location.hash = indirizzi.installa
              }
        }
      />
      <main
        className={
          // `isolate`: i livelli di Leaflet (z-index fino a 1000) e la barra
          // flottante restano chiusi qui dentro, sotto il menu e l'intestazione.
          aTuttaPagina
            ? 'relative isolate min-h-0 flex-1 lg:col-start-2'
            : 'mx-auto w-full max-w-[1200px] flex-1 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] lg:col-start-2'
        }
      >
        {conAttivita && stato.fase === 'caricamento' && <p className="mt-8 text-center text-testo-tenue">Carico…</p>}
        {conAttivita && stato.fase === 'errore' && (
          <p className="mt-8 px-3 text-center text-testo-tenue" role="alert">
            {stato.messaggio}{' '}
            <button type="button" className="font-semibold text-montagna-scura underline" onClick={() => void ricarica()}>
              Riprova
            </button>
          </p>
        )}
        {rotta === 'valigia' && <PaginaValigia onAvviso={setAvviso} />}
        {rotta === 'installa' && <Installa stato={statoInstallazione} />}
        {rotta === 'coupon' && stato.fase === 'pronto' && statoCoupon.fase === 'caricamento' && (
          <p className="mt-8 text-center text-testo-tenue">Carico…</p>
        )}
        {rotta === 'coupon' && stato.fase === 'pronto' && statoCoupon.fase === 'errore' && (
          <p className="mt-8 px-3 text-center text-testo-tenue" role="alert">
            {statoCoupon.messaggio}{' '}
            <button type="button" className="font-semibold text-montagna-scura underline" onClick={() => void couponApp.ricarica()}>
              Riprova
            </button>
          </p>
        )}
        {rotta === 'coupon' && stato.fase === 'pronto' && statoCoupon.fase === 'pronto' && (
          <PaginaCoupon
            coupon={statoCoupon.coupon}
            attivita={stato.attivita}
            onNuovo={() => setNuovoCoupon(true)}
            onModifica={setCouponDaModificare}
            onUsato={cambiaUsato}
            onElimina={(c) => {
              setErroreCoupon(null)
              setCouponDaEliminare(c)
            }}
            onDettagliAttivita={apriDettagli}
          />
        )}
        {rotta === 'catena' && stato.fase === 'pronto' && <PaginaCatena attivita={stato.attivita} onDettagli={apriDettagli} />}
        {rotta === 'passaporto' && stato.fase === 'pronto' && <PaginaPassaporto attivita={stato.attivita} casa={casa} onDettagli={apriDettagli} />}
        {rotta === 'statistiche' && stato.fase === 'pronto' && <PaginaStatistiche attivita={stato.attivita} onDettagli={apriDettagli} />}
        {suMappa && stato.fase === 'pronto' && (
          <Suspense fallback={<p className="mt-8 text-center text-testo-tenue">Carico la mappa…</p>}>
            <div className="absolute inset-0">
              <Mappa attivita={daMostrare(stato.attivita)} casa={casa} onDettagli={apriDettagli} />
            </div>
            <BarraMappa
              ricerca={ricerca}
              onRicerca={setRicerca}
              filtri={filtriVisti}
              onFiltri={cambiaFiltri}
              conDistanza={casa !== null}
              mostraCompletati={mostraCompletati}
              quantiCompletati={quantiCompletati(delTipoVisto(stato.attivita))}
              onMostraCompletati={setMostraCompletati}
              tipo={tipoMappa}
              onTipo={setTipoMappa}
              chiavi={chiavi}
              stagione={filtroStagione}
            />
          </Suspense>
        )}
        {tipoPagina && stato.fase === 'pronto' && (
          <>
            <BarraElenco
              ricerca={ricerca}
              onRicerca={setRicerca}
              filtri={filtriVisti}
              onFiltri={cambiaFiltri}
              conDistanza={casa !== null}
              mostraCompletati={mostraCompletati}
              quantiCompletati={quantiCompletati(delTipoVisto(stato.attivita))}
              onMostraCompletati={setMostraCompletati}
              mostrati={daMostrare(stato.attivita).length}
              totali={delTipoVisto(stato.attivita).length}
              chiavi={chiavi}
              stagione={filtroStagione}
            />
            <Elenco
              tipo={tipoPagina}
              attivita={ordina(daMostrare(stato.attivita), ordinamento, casa)}
              ordinamento={ordinamento}
              onOrdina={(colonna) => setOrdinamento((prima) => tocca(prima, colonna))}
              ricerca={ricerca}
              conFiltri={quantiFiltri(filtriVisti) > 0}
              casa={casa}
              onNuovo={apriNuovo}
              onDettagli={apriDettagli}
              nascosti={mostraCompletati ? 0 : quantiCompletati(delTipoVisto(stato.attivita))}
              onCompletato={cambiaCompletato}
              onRinomina={setDaModificare}
              onElimina={(t) => {
                setErroreEliminazione(null)
                setDaEliminare(t)
              }}
            />
          </>
        )}
      </main>
      {nuovo && (
        <ModaleAttivita
          tipoIniziale={nuovo}
          condiviso={condiviso ?? undefined}
          esistenti={esistenti}
          onSalva={conViaggi(crea)}
          onChiudi={() => {
            setNuovo(null)
            setCondiviso(null)
          }}
        />
      )}
      {dettaglio && !daModificare && !daEliminare && !completando && !daScompletare && (
        <ModaleDettagli
          attivita={dettaglio}
          casa={casa}
          coupon={usatiIn(tuttiCoupon, dettaglio)}
          onModifica={() => setDaModificare(dettaglio)}
          onCompletato={() => cambiaCompletato(dettaglio)}
          onChiudi={() => setInDettaglio(null)}
        />
      )}
      {completando && (
        <ModaleCompletamento
          attivita={completando}
          tutte={esistenti}
          casa={casa}
          onSalva={(dati) => segnaCompletato(completando.id, dati)}
          onChiudi={() => setDaCompletare(null)}
          onFine={() => {
            setDaCompletare(null)
            setInDettaglio(null)
          }}
        />
      )}
      {daScompletare && (
        <Conferma
          titolo="Togli completato"
          conferma="Togli completato"
          onConferma={() => void confermaScompletato()}
          onAnnulla={() => {
            setDaScompletare(null)
            setErroreCompletato(null)
          }}
        >
          <p className="m-0">
            <strong>{daScompletare.nome}</strong> torna fra quelli da fare
            {daScompletare.tipo === 'trekking' ? ': la sua cima sparisce dalla catena' : ': il suo timbro sparisce dal passaporto'}, e
            si perdono la data e i numeri veri del giro. Le note restano.
          </p>
          {erroreCompletato && (
            <p className="mt-2 mb-0 text-xs text-pericolo" role="alert">
              {erroreCompletato}
            </p>
          )}
        </Conferma>
      )}
      {daModificare && (
        <ModaleAttivita
          iniziale={{
            tipo: daModificare.tipo,
            nome: daModificare.nome,
            link: daModificare.link,
            note: daModificare.note,
            dislivello: daModificare.dislivello,
            durata_ore: daModificare.durata_ore,
            luogo_nome: daModificare.luogo_nome,
            lat: daModificare.lat,
            lon: daModificare.lon,
            viaggio_minuti: daModificare.viaggio_minuti,
            viaggio_manuale: daModificare.viaggio_manuale,
            stagioni: daModificare.stagioni,
          }}
          esistenti={esistenti}
          escludi={daModificare.id}
          onSalva={conViaggi((campi) => aggiorna(daModificare.id, campi))}
          onChiudi={() => setDaModificare(null)}
          onElimina={() => {
            setErroreEliminazione(null)
            setDaEliminare(daModificare)
            setDaModificare(null)
          }}
        />
      )}
      {daRicalcolare > 0 && (
        <Conferma
          titolo="Percorsi mancanti"
          conferma="Ricalcola percorsi mancanti"
          onConferma={() => {
            setDaRicalcolare(0)
            if (casa) void calcolaViaggi(casa)
          }}
          onAnnulla={() => setDaRicalcolare(0)}
        >
          <p className="m-0">
            {daRicalcolare === 1
              ? "A un'attività manca il tempo di viaggio da casa."
              : `A ${daRicalcolare} attività manca il tempo di viaggio da casa.`}
          </p>
        </Conferma>
      )}
      {luoghiTolti.length > 0 && (
        <div
          className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-md items-start gap-2 rounded-[11px] bg-montagna-scura p-3 text-sm text-panna shadow-lg"
          role="status"
        >
          <p className="m-0 flex-1">
            Nessun percorso in auto per <strong>{luoghiTolti.join(', ')}</strong>: ho tolto il luogo, si può
            reinserire in modifica.
          </p>
          <button type="button" className="grid size-7 shrink-0 place-items-center rounded-lg" aria-label="Chiudi" onClick={chiudiLuoghiTolti}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
      {avviso && <Avviso messaggio={avviso} onChiudi={chiudiAvviso} />}
      {nuovoCoupon && (
        <ModaleCoupon fornitori={fornitori(tuttiCoupon)} onSalva={couponApp.crea} onChiudi={() => setNuovoCoupon(false)} />
      )}
      {couponDaModificare && (
        <ModaleCoupon
          iniziale={{
            nome: couponDaModificare.nome,
            fornitore: couponDaModificare.fornitore,
            scadenza: couponDaModificare.scadenza,
            note: couponDaModificare.note,
          }}
          fornitori={fornitori(tuttiCoupon)}
          onSalva={(campi) => couponApp.aggiorna(couponDaModificare.id, campi)}
          onChiudi={() => setCouponDaModificare(null)}
          onElimina={() => {
            setErroreCoupon(null)
            setCouponDaEliminare(couponDaModificare)
            setCouponDaModificare(null)
          }}
        />
      )}
      {couponDaUsare && (
        <ModaleUsato
          coupon={couponDaUsare}
          attivita={esistenti}
          onSalva={(dati) => couponApp.segnaUsato(couponDaUsare.id, dati)}
          onChiudi={() => setCouponDaUsare(null)}
        />
      )}
      {couponDaTogliere && (
        <Conferma
          titolo="Togli usato"
          conferma="Togli usato"
          onConferma={() => void confermaTogliUsato()}
          onAnnulla={() => {
            setCouponDaTogliere(null)
            setErroreCoupon(null)
          }}
        >
          <p className="m-0">
            <strong>{couponDaTogliere.nome}</strong> torna fra quelli da usare, e si perdono il giorno e il giro in cui è
            stato usato.
          </p>
          {erroreCoupon && (
            <p className="mt-2 mb-0 text-xs text-pericolo" role="alert">
              {erroreCoupon}
            </p>
          )}
        </Conferma>
      )}
      {couponDaEliminare && (
        <Conferma
          titolo="Elimina coupon"
          conferma="Elimina"
          pericolo
          onConferma={() => void confermaEliminaCoupon()}
          onAnnulla={() => {
            setCouponDaEliminare(null)
            setErroreCoupon(null)
          }}
        >
          <p className="m-0">
            Elimino <strong>{couponDaEliminare.nome}</strong>? Non si torna indietro.
          </p>
          {erroreCoupon && (
            <p className="mt-2 mb-0 text-xs text-pericolo" role="alert">
              {erroreCoupon}
            </p>
          )}
        </Conferma>
      )}
      {daEliminare && (
        <Conferma
          titolo={TESTI[daEliminare.tipo].elimina}
          conferma="Elimina"
          pericolo
          onConferma={() => void confermaEliminazione()}
          onAnnulla={chiudiEliminazione}
        >
          <p className="m-0">
            Elimino <strong>{daEliminare.nome}</strong>? Non si torna indietro.
          </p>
          {erroreEliminazione && (
            <p className="mt-2 mb-0 text-xs text-pericolo" role="alert">
              {erroreEliminazione}
            </p>
          )}
        </Conferma>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Check, ChevronDown, Gift, Pencil, Plus, Trash2 } from 'lucide-react'
import { couponVisibili, cercaCoupon, ordinaCoupon, quantiUsati, statoScadenza, testoScadenza, type StatoScadenza } from '../dominio/coupon'
import { oggi } from '../dominio/completamento'
import type { Attivita, Coupon } from '../dominio/tipi'
import { Markdown } from './Markdown'
import { MostraCompletati } from './MostraCompletati'
import { useInterruttore } from './preferenze'
import { Ricerca } from './Ricerca'

interface Props {
  coupon: Coupon[]
  /** Per scrivere in quale attività è stato usato, e aprirla. */
  attivita: Attivita[]
  onNuovo: () => void
  onModifica: (coupon: Coupon) => void
  /** Segna usato (apre il modale col giorno) o lo toglie (chiede conferma). */
  onUsato: (coupon: Coupon) => void
  onElimina: (coupon: Coupon) => void
  onDettagliAttivita: (attivita: Attivita) => void
}

const data = new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
const giorno = (testo: string) => data.format(new Date(`${testo}T00:00:00`))

/** I colori del badge della scadenza: rosso quando è scaduto o scade oggi, sole quando manca meno di un mese. */
const COLORE: Record<StatoScadenza, string> = {
  scaduto: 'bg-pericolo text-panna',
  oggi: 'bg-pericolo text-panna',
  vicina: 'bg-sole text-testo',
  lontana: 'bg-ghiaccio text-montagna-scura',
  senza: 'bg-fondo text-testo-tenue',
  usato: 'bg-fondo text-testo-tenue',
}

/**
 * I coupon e i cofanetti regalo (docs/09-interfaccia.md): esperienze già
 * pagate, dalla scadenza più vicina. Il cerchio a sinistra segna usato; gli
 * usati spariscono, a meno che non si accenda "Mostra usati".
 */
export function PaginaCoupon({ coupon, attivita, onNuovo, onModifica, onUsato, onElimina, onDettagliAttivita }: Props) {
  const [ricerca, setRicerca] = useState('')
  const [mostraUsati, setMostraUsati] = useInterruttore('coupon_usati', false)
  const [aperte, setAperte] = useState<readonly string[]>([])
  const apriChiudi = (id: string) =>
    setAperte((prima) => (prima.includes(id) ? prima.filter((x) => x !== id) : [...prima, id]))

  const adesso = oggi()
  const usati = quantiUsati(coupon)
  const mostrati = ordinaCoupon(cercaCoupon(couponVisibili(coupon, mostraUsati), ricerca))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Ricerca testo={ricerca} onCambia={setRicerca} />
        <button
          type="button"
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[11px] bg-montagna px-3 font-semibold text-panna hover:bg-montagna-scura"
          onClick={onNuovo}
        >
          <Plus className="size-[18px]" aria-hidden="true" />
          <span className="max-sm:sr-only">Nuovo coupon</span>
        </button>
      </div>
      <MostraCompletati acceso={mostraUsati} quanti={usati} onCambia={setMostraUsati} etichetta="Mostra usati" />

      {mostrati.length === 0 ? (
        <p className="mt-8 text-center text-testo-tenue">
          {ricerca.trim() !== '' ? (
            'Nessun coupon con questo nome.'
          ) : coupon.length > 0 ? (
            'Sono tutti usati.'
          ) : (
            <>
              Nessun coupon.{' '}
              <button type="button" className="font-semibold text-montagna-scura underline" onClick={onNuovo}>
                Aggiungi il primo
              </button>
              .
            </>
          )}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-[11px] border border-bordo bg-white">
          {mostrati.map((c) => {
            const stato = statoScadenza(c, adesso)
            const usatoPer = c.attivita_id ? (attivita.find((a) => a.id === c.attivita_id) ?? null) : null
            const aperta = aperte.includes(c.id)
            return (
              <li key={c.id} className="border-b border-bordo last:border-0">
                <div className="flex items-start gap-1 py-1 pr-1 pl-1">
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-fondo"
                    aria-pressed={c.usato_il !== null}
                    aria-label={c.usato_il !== null ? `Togli usato a ${c.nome}` : `Segna ${c.nome} come usato`}
                    onClick={() => onUsato(c)}
                  >
                    <span
                      className={`grid size-[22px] place-items-center rounded-full border ${
                        c.usato_il !== null ? 'border-montagna-scura bg-montagna-scura text-panna' : 'border-bordo'
                      }`}
                    >
                      {c.usato_il !== null && <Check className="size-[15px]" aria-hidden="true" />}
                    </span>
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${COLORE[stato]}`}
                        title={c.scadenza ? `Scadenza ${giorno(c.scadenza)}` : undefined}
                      >
                        {testoScadenza(c, adesso, giorno)}
                      </span>
                      <button
                        type="button"
                        className={`min-w-0 text-left font-semibold hover:underline ${c.usato_il !== null ? 'text-testo-tenue line-through' : ''}`}
                        onClick={() => onModifica(c)}
                      >
                        {c.nome}
                      </button>
                    </div>
                    {(c.fornitore || c.usato_il) && (
                      <p className="m-0 text-sm text-testo-tenue">
                        {c.fornitore}
                        {c.fornitore && c.usato_il && ' · '}
                        {c.usato_il && (
                          <>
                            Usato il {giorno(c.usato_il)}
                            {usatoPer && (
                              <>
                                {' per '}
                                <button
                                  type="button"
                                  className="font-semibold text-montagna-scura underline"
                                  onClick={() => onDettagliAttivita(usatoPer)}
                                >
                                  {usatoPer.nome}
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </p>
                    )}
                    {aperta && c.note && (
                      <div className="mt-1 rounded-[11px] bg-fondo p-3 text-sm">
                        <Markdown testo={c.note} />
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center">
                    {c.note && (
                      <button
                        type="button"
                        className="grid size-11 place-items-center rounded-[11px] text-testo-tenue hover:bg-fondo"
                        aria-expanded={aperta}
                        aria-label={aperta ? `Chiudi le note di ${c.nome}` : `Apri le note di ${c.nome}`}
                        onClick={() => apriChiudi(c.id)}
                      >
                        <ChevronDown className={`size-[18px] transition-transform ${aperta ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="grid size-11 place-items-center rounded-[11px] text-testo-tenue hover:bg-fondo max-sm:hidden"
                      aria-label={`Modifica ${c.nome}`}
                      onClick={() => onModifica(c)}
                    >
                      <Pencil className="size-[18px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="grid size-11 place-items-center rounded-[11px] text-testo-tenue hover:bg-fondo hover:text-pericolo max-sm:hidden"
                      aria-label={`Elimina ${c.nome}`}
                      onClick={() => onElimina(c)}
                    >
                      <Trash2 className="size-[18px]" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {coupon.length > 0 && (
        <p className="m-0 flex items-center justify-center gap-1.5 text-xs text-testo-tenue">
          <Gift className="size-[14px]" aria-hidden="true" />
          Il badge diventa giallo a un mese dalla scadenza.
        </p>
      )}
    </div>
  )
}

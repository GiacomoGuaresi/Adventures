import { useId, useState } from 'react'
import { dataValida, oggi } from '../dominio/completamento'
import type { Attivita, Coupon, DatiUso } from '../dominio/tipi'
import { CAMPO } from './CampoNumero'
import { Modale } from './Modale'

interface Props {
  coupon: Coupon
  attivita: Attivita[]
  onSalva: (dati: DatiUso) => Promise<unknown>
  onChiudi: () => void
}

/**
 * Le attività fra cui scegliere: prima quelle completate, dalla più recente,
 * poi quelle da fare per nome. Un cofanetto si usa spesso per un giro già
 * fatto, ma anche per uno prenotato.
 */
function inOrdine(elenco: readonly Attivita[]): Attivita[] {
  return [...elenco].sort((a, b) => {
    if (a.completato !== b.completato) return a.completato ? -1 : 1
    const da = a.completato_il ?? ''
    const db = b.completato_il ?? ''
    if (da !== db) return da < db ? 1 : -1
    return a.nome.localeCompare(b.nome, 'it')
  })
}

/** Segna un coupon come usato (docs/02-funzionalita.md): il giorno e, se c'è, il trekking o l'avventura. */
export function ModaleUsato({ coupon, attivita, onSalva, onChiudi }: Props) {
  const id = useId()
  const [giorno, setGiorno] = useState(oggi())
  const [attivitaId, setAttivitaId] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const valida = dataValida(giorno)
  const completate = inOrdine(attivita.filter((a) => a.completato))
  const daFare = inOrdine(attivita.filter((a) => !a.completato))

  const salva = async () => {
    if (!valida || salvando) return
    setSalvando(true)
    setErrore(null)
    try {
      await onSalva({ usato_il: giorno, attivita_id: attivitaId === '' ? null : attivitaId })
      onChiudi()
    } catch (e) {
      setErrore((e as Error).message)
      setSalvando(false)
    }
  }

  return (
    <Modale
      titolo="Segna usato"
      onChiudi={onChiudi}
      piede={
        <>
          <button type="button" className="min-h-11 rounded-[11px] px-4 font-semibold text-testo-tenue hover:bg-fondo" onClick={onChiudi}>
            Annulla
          </button>
          <button
            type="button"
            disabled={!valida || salvando}
            className="min-h-11 rounded-[11px] bg-montagna px-4 font-semibold text-panna hover:bg-montagna-scura disabled:opacity-50"
            onClick={() => void salva()}
          >
            {salvando ? 'Salvo…' : 'Segna usato'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0">
          <strong>{coupon.nome}</strong>
        </p>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold" htmlFor={`${id}-giorno`}>
            Usato il
          </label>
          <input
            id={`${id}-giorno`}
            type="date"
            max={oggi()}
            aria-invalid={!valida}
            className={`${CAMPO} ${valida ? '' : 'border-pericolo'}`}
            value={giorno}
            onChange={(e) => setGiorno(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold" htmlFor={`${id}-attivita`}>
            Per quale giro
          </label>
          <select id={`${id}-attivita`} className={CAMPO} value={attivitaId} onChange={(e) => setAttivitaId(e.target.value)}>
            <option value="">Nessuno</option>
            {completate.length > 0 && (
              <optgroup label="Completati">
                {completate.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </optgroup>
            )}
            {daFare.length > 0 && (
              <optgroup label="Da fare">
                {daFare.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <p className="m-0 text-xs text-testo-tenue">Facoltativo: il coupon comparirà nei dettagli del trekking o dell'avventura.</p>
        </div>
        {errore && (
          <p className="m-0 text-xs text-pericolo" role="alert">
            {errore}
          </p>
        )}
      </div>
    </Modale>
  )
}

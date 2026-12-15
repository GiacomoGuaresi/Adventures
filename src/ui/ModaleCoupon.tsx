import { useId, useState, type FormEvent } from 'react'
import { testoONull } from '../dominio/coupon'
import type { CampiCoupon } from '../dominio/tipi'
import { CAMPO } from './CampoNumero'
import { EditorMarkdown } from './EditorMarkdown'
import { Modale } from './Modale'

interface Props {
  /** I campi del coupon da modificare; senza, il form è per uno nuovo. */
  iniziale?: CampiCoupon
  /** I fornitori già scritti, suggeriti mentre si scrive. */
  fornitori: string[]
  onSalva: (campi: CampiCoupon) => Promise<unknown>
  onChiudi: () => void
  /** Solo in modifica: apre la conferma dell'eliminazione. */
  onElimina?: () => void
}

/**
 * Il form di un coupon o di un cofanetto (docs/02-funzionalita.md): nome,
 * fornitore, scadenza e note in Markdown, dove stanno codice e link per
 * prenotare. Solo il nome è obbligatorio.
 */
export function ModaleCoupon({ iniziale, fornitori, onSalva, onChiudi, onElimina }: Props) {
  const id = useId()
  const [nome, setNome] = useState(iniziale?.nome ?? '')
  const [fornitore, setFornitore] = useState(iniziale?.fornitore ?? '')
  const [scadenza, setScadenza] = useState(iniziale?.scadenza ?? '')
  const [note, setNote] = useState(iniziale?.note ?? '')
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const nomeVuoto = nome.trim() === ''

  const salva = async (evento?: FormEvent) => {
    evento?.preventDefault()
    if (nomeVuoto || salvando) return
    setSalvando(true)
    setErrore(null)
    try {
      await onSalva({
        nome: nome.trim(),
        fornitore: testoONull(fornitore),
        scadenza: scadenza === '' ? null : scadenza,
        note: testoONull(note),
      })
      onChiudi()
    } catch (e) {
      setErrore((e as Error).message)
      setSalvando(false)
    }
  }

  return (
    <Modale
      titolo={iniziale ? 'Modifica coupon' : 'Nuovo coupon'}
      onChiudi={onChiudi}
      mobile="schermoIntero"
      piede={
        <>
          {onElimina && (
            <button
              type="button"
              className="mr-auto min-h-11 rounded-[11px] px-4 font-semibold text-pericolo hover:bg-fondo"
              onClick={onElimina}
            >
              Elimina
            </button>
          )}
          <button type="button" className="min-h-11 rounded-[11px] px-4 font-semibold text-testo-tenue hover:bg-fondo" onClick={onChiudi}>
            Annulla
          </button>
          <button
            type="submit"
            form={`${id}-form`}
            disabled={nomeVuoto || salvando}
            className="min-h-11 rounded-[11px] bg-montagna px-4 font-semibold text-panna hover:bg-montagna-scura disabled:opacity-50"
          >
            {salvando ? 'Salvo…' : 'Salva'}
          </button>
        </>
      }
    >
      <form id={`${id}-form`} className="flex flex-col gap-4" onSubmit={(e) => void salva(e)}>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold" htmlFor={`${id}-nome`}>
            Nome
          </label>
          <input
            id={`${id}-nome`}
            type="text"
            autoFocus
            enterKeyHint="next"
            className={CAMPO}
            placeholder="Smartbox 3 giorni spa e gusto"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label className="text-sm font-semibold" htmlFor={`${id}-fornitore`}>
              Fornitore
            </label>
            <input
              id={`${id}-fornitore`}
              type="text"
              list={`${id}-fornitori`}
              enterKeyHint="next"
              className={CAMPO}
              placeholder="Smartbox, Wonderbox…"
              value={fornitore}
              onChange={(e) => setFornitore(e.target.value)}
            />
            <datalist id={`${id}-fornitori`}>
              {fornitori.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label className="text-sm font-semibold" htmlFor={`${id}-scadenza`}>
              Scadenza
            </label>
            <input
              id={`${id}-scadenza`}
              type="date"
              className={CAMPO}
              value={scadenza}
              onChange={(e) => setScadenza(e.target.value)}
            />
            <p className="m-0 text-xs text-testo-tenue">Vuota se non scade.</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Note</span>
          <EditorMarkdown
            etichetta="Note: codice, link per prenotare, condizioni"
            valore={note}
            onCambia={setNote}
            righe={5}
          />
        </div>
        {errore && (
          <p className="m-0 text-xs text-pericolo" role="alert">
            {errore}
          </p>
        )}
      </form>
    </Modale>
  )
}

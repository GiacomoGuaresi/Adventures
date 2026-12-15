import { useCallback, useEffect, useState } from 'react'
import { coupon } from '../dati'
import { rimuovi, sostituisci } from '../dominio/elenco'
import type { CampiCoupon, Coupon, DatiUso } from '../dominio/tipi'

export type StatoCoupon =
  | { fase: 'caricamento' }
  | { fase: 'errore'; messaggio: string }
  | { fase: 'pronto'; coupon: Coupon[] }

/**
 * I coupon, letti all'apertura e ogni volta che l'app torna in primo piano:
 * servono anche fuori dalla loro pagina, per il pallino nel menu e per i
 * dettagli delle attività in cui sono stati usati.
 */
export function useCoupon() {
  const [stato, setStato] = useState<StatoCoupon>({ fase: 'caricamento' })

  const ricarica = useCallback(async () => {
    setStato((prima) => (prima.fase === 'pronto' ? prima : { fase: 'caricamento' }))
    try {
      setStato({ fase: 'pronto', coupon: await coupon().elenco() })
    } catch (errore) {
      setStato({ fase: 'errore', messaggio: (errore as Error).message })
    }
  }, [])

  useEffect(() => {
    void ricarica()
    const visibile = () => {
      if (document.visibilityState === 'visible') void ricarica()
    }
    document.addEventListener('visibilitychange', visibile)
    return () => document.removeEventListener('visibilitychange', visibile)
  }, [ricarica])

  const cambia = useCallback(
    (riga: Coupon) =>
      setStato((prima) => (prima.fase === 'pronto' ? { ...prima, coupon: sostituisci(prima.coupon, riga) } : prima)),
    [],
  )

  /** Se non riesce lancia l'errore, e il modale lo mostra. */
  const crea = useCallback(async (campi: CampiCoupon) => {
    const creato = await coupon().crea(campi)
    setStato((prima) => (prima.fase === 'pronto' ? { ...prima, coupon: [creato, ...prima.coupon] } : prima))
    return creato
  }, [])

  const aggiorna = useCallback(async (id: string, campi: CampiCoupon) => {
    const cambiato = await coupon().aggiorna(id, campi)
    cambia(cambiato)
    return cambiato
  }, [cambia])

  const segnaUsato = useCallback(async (id: string, dati: DatiUso | null) => {
    const cambiato = await coupon().segnaUsato(id, dati)
    cambia(cambiato)
    return cambiato
  }, [cambia])

  const elimina = useCallback(async (id: string) => {
    await coupon().elimina(id)
    setStato((prima) => (prima.fase === 'pronto' ? { ...prima, coupon: rimuovi(prima.coupon, id) } : prima))
  }, [])

  /**
   * Un'attività eliminata: il database stacca da solo i suoi coupon
   * (`on delete set null`), qui si fa lo stesso senza rileggere.
   */
  const staccaAttivita = useCallback((attivitaId: string) => {
    setStato((prima) =>
      prima.fase === 'pronto'
        ? { ...prima, coupon: prima.coupon.map((c) => (c.attivita_id === attivitaId ? { ...c, attivita_id: null } : c)) }
        : prima,
    )
  }, [])

  return { stato, ricarica, crea, aggiorna, segnaUsato, elimina, staccaAttivita }
}

/**
 * I coupon e i cofanetti regalo (docs/02-funzionalita.md): quanto manca alla
 * scadenza, in che ordine si vedono, la ricerca e il pallino nel menu.
 */

import { normalizza } from './ricerca'
import type { Attivita, Coupon } from './tipi'

/**
 * Da quanti giorni prima la scadenza è "vicina": un cofanetto va prenotato con
 * anticipo, quindi un mese e non i 3 giorni delle scadenze di Projects.
 */
export const SCADENZA_VICINA = 30

export type StatoScadenza = 'usato' | 'scaduto' | 'oggi' | 'vicina' | 'lontana' | 'senza'

/** I giorni da `da` ad `a`, tutte e due `AAAA-MM-GG`: negativo se `a` è prima. */
export function giorniTra(da: string, a: string): number {
  const giorno = (data: string) => {
    const [anno, mese, g] = data.split('-').map(Number)
    return Date.UTC(anno, mese - 1, g)
  }
  return Math.round((giorno(a) - giorno(da)) / 86_400_000)
}

/** A che punto è il coupon rispetto a oggi (`AAAA-MM-GG`). */
export function statoScadenza(coupon: Pick<Coupon, 'scadenza' | 'usato_il'>, oggi: string): StatoScadenza {
  if (coupon.usato_il !== null) return 'usato'
  if (coupon.scadenza === null) return 'senza'
  const giorni = giorniTra(oggi, coupon.scadenza)
  if (giorni < 0) return 'scaduto'
  if (giorni === 0) return 'oggi'
  return giorni <= SCADENZA_VICINA ? 'vicina' : 'lontana'
}

/** Il testo del badge: "Scade il …", "Scade oggi", "Scaduto da 3 giorni"… */
export function testoScadenza(coupon: Pick<Coupon, 'scadenza' | 'usato_il'>, oggi: string, formatta: (data: string) => string): string {
  const stato = statoScadenza(coupon, oggi)
  if (stato === 'senza') return 'Senza scadenza'
  const scadenza = coupon.scadenza!
  const giorni = giorniTra(oggi, scadenza)
  if (stato === 'usato') return `Scadeva il ${formatta(scadenza)}`
  if (stato === 'oggi') return 'Scade oggi'
  if (stato === 'scaduto') return giorni === -1 ? 'Scaduto ieri' : `Scaduto da ${-giorni} giorni`
  if (giorni === 1) return 'Scade domani'
  if (stato === 'vicina') return `Scade fra ${giorni} giorni`
  return `Scade il ${formatta(scadenza)}`
}

/**
 * L'ordine dell'elenco: prima quelli da usare, dalla scadenza più vicina (gli
 * scaduti in cima), poi quelli senza scadenza per nome, in fondo gli usati
 * dal più recente.
 */
export function ordinaCoupon(elenco: readonly Coupon[]): Coupon[] {
  const gruppo = (c: Coupon) => (c.usato_il !== null ? 2 : c.scadenza === null ? 1 : 0)
  return [...elenco].sort((a, b) => {
    const differenza = gruppo(a) - gruppo(b)
    if (differenza !== 0) return differenza
    if (a.usato_il !== null && b.usato_il !== null && a.usato_il !== b.usato_il) return a.usato_il < b.usato_il ? 1 : -1
    if (a.scadenza !== null && b.scadenza !== null && a.scadenza !== b.scadenza) return a.scadenza < b.scadenza ? -1 : 1
    return a.nome.localeCompare(b.nome, 'it')
  })
}

/** Quelli che contengono il testo nel nome, nel fornitore o nelle note; con la ricerca vuota, tutti. */
export function cercaCoupon(elenco: readonly Coupon[], testo: string): Coupon[] {
  const cercato = normalizza(testo)
  if (cercato === '') return [...elenco]
  return elenco.filter((c) => [c.nome, c.fornitore ?? '', c.note ?? ''].some((campo) => normalizza(campo).includes(cercato)))
}

/** Gli usati spariscono, a meno che non si accenda "Mostra usati". */
export function couponVisibili(elenco: readonly Coupon[], mostraUsati: boolean): Coupon[] {
  return mostraUsati ? [...elenco] : elenco.filter((c) => c.usato_il === null)
}

export function quantiUsati(elenco: readonly Coupon[]): number {
  return elenco.filter((c) => c.usato_il !== null).length
}

/** Quanti sono scaduti o in scadenza fra non più di un mese: il pallino nel menu. */
export function daUsarePresto(elenco: readonly Coupon[], oggi: string): number {
  return elenco.filter((c) => {
    const stato = statoScadenza(c, oggi)
    return stato === 'scaduto' || stato === 'oggi' || stato === 'vicina'
  }).length
}

/** I fornitori già scritti, senza doppioni e in ordine: i suggerimenti del form. */
export function fornitori(elenco: readonly Coupon[]): string[] {
  const visti = new Map<string, string>()
  for (const c of elenco) {
    const f = c.fornitore?.trim()
    if (f && !visti.has(normalizza(f))) visti.set(normalizza(f), f)
  }
  return [...visti.values()].sort((a, b) => a.localeCompare(b, 'it'))
}

/** I coupon usati in quell'attività: compaiono nei suoi dettagli. */
export function usatiIn(elenco: readonly Coupon[], attivita: Pick<Attivita, 'id'>): Coupon[] {
  return elenco.filter((c) => c.attivita_id === attivita.id)
}

/** Un campo di testo del form: vuoto vuol dire `null`. */
export function testoONull(testo: string): string | null {
  const pulito = testo.trim()
  return pulito === '' ? null : pulito
}

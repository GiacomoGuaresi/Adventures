import { describe, expect, it } from 'vitest'
import {
  couponVisibili,
  cercaCoupon,
  daUsarePresto,
  fornitori,
  giorniTra,
  ordinaCoupon,
  quantiUsati,
  statoScadenza,
  testoScadenza,
  testoONull,
  usatiIn,
} from './coupon'
import type { Coupon } from './tipi'

function coupon(campi: Partial<Coupon> & { id: string }): Coupon {
  return {
    nome: `Coupon ${campi.id}`,
    fornitore: null,
    scadenza: null,
    note: null,
    usato_il: null,
    attivita_id: null,
    creato_il: '2026-12-01T10:00:00Z',
    modificato_il: '2026-12-01T10:00:00Z',
    ...campi,
  }
}

const OGGI = '2026-12-15'

describe('giorniTra', () => {
  it('conta i giorni anche a cavallo dei mesi e dell’ora legale', () => {
    expect(giorniTra('2026-12-15', '2026-12-16')).toBe(1)
    expect(giorniTra('2026-03-28', '2026-03-30')).toBe(2)
    expect(giorniTra('2026-12-15', '2027-01-14')).toBe(30)
    expect(giorniTra('2026-12-15', '2026-12-10')).toBe(-5)
  })
})

describe('statoScadenza', () => {
  it('distingue usato, senza scadenza, scaduto, oggi, vicina e lontana', () => {
    expect(statoScadenza({ scadenza: '2026-01-01', usato_il: '2025-12-01' }, OGGI)).toBe('usato')
    expect(statoScadenza({ scadenza: null, usato_il: null }, OGGI)).toBe('senza')
    expect(statoScadenza({ scadenza: '2026-12-14', usato_il: null }, OGGI)).toBe('scaduto')
    expect(statoScadenza({ scadenza: OGGI, usato_il: null }, OGGI)).toBe('oggi')
    expect(statoScadenza({ scadenza: '2027-01-14', usato_il: null }, OGGI)).toBe('vicina')
    expect(statoScadenza({ scadenza: '2027-01-15', usato_il: null }, OGGI)).toBe('lontana')
  })
})

describe('testoScadenza', () => {
  const formatta = (data: string) => data.split('-').reverse().join('/')

  it('dice quanto manca o da quanto è scaduto', () => {
    expect(testoScadenza({ scadenza: '2026-12-31', usato_il: null }, OGGI, formatta)).toBe('Scade fra 16 giorni')
    expect(testoScadenza({ scadenza: '2026-12-16', usato_il: null }, OGGI, formatta)).toBe('Scade domani')
    expect(testoScadenza({ scadenza: OGGI, usato_il: null }, OGGI, formatta)).toBe('Scade oggi')
    expect(testoScadenza({ scadenza: '2026-12-14', usato_il: null }, OGGI, formatta)).toBe('Scaduto ieri')
    expect(testoScadenza({ scadenza: '2026-12-01', usato_il: null }, OGGI, formatta)).toBe('Scaduto da 14 giorni')
    expect(testoScadenza({ scadenza: '2028-01-25', usato_il: null }, OGGI, formatta)).toBe('Scade il 25/01/2028')
    expect(testoScadenza({ scadenza: null, usato_il: null }, OGGI, formatta)).toBe('Senza scadenza')
    expect(testoScadenza({ scadenza: '2027-06-19', usato_il: '2026-11-01' }, OGGI, formatta)).toBe('Scadeva il 19/06/2027')
  })
})

describe('ordinaCoupon', () => {
  it('mette prima i da usare per scadenza, poi i senza scadenza per nome, poi gli usati dal più recente', () => {
    const elenco = [
      coupon({ id: 'u1', usato_il: '2026-05-01' }),
      coupon({ id: 's2', nome: 'Zoo' }),
      coupon({ id: 'b', scadenza: '2028-01-25' }),
      coupon({ id: 'u2', usato_il: '2026-10-01' }),
      coupon({ id: 'a', scadenza: '2026-12-31' }),
      coupon({ id: 's1', nome: 'Acquario' }),
      coupon({ id: 'x', scadenza: '2026-12-01' }),
    ]
    expect(ordinaCoupon(elenco).map((c) => c.id)).toEqual(['x', 'a', 'b', 's1', 's2', 'u2', 'u1'])
  })
})

describe('cercaCoupon', () => {
  const elenco = [
    coupon({ id: '1', nome: 'Brividi in pista', fornitore: 'Smartbox' }),
    coupon({ id: '2', nome: 'Ingresso SPA', note: 'Prenotare su [qcterme](https://qcterme.com)' }),
  ]

  it('cerca nel nome, nel fornitore e nelle note, senza accenti né maiuscole', () => {
    expect(cercaCoupon(elenco, 'smart').map((c) => c.id)).toEqual(['1'])
    expect(cercaCoupon(elenco, 'QCTERME').map((c) => c.id)).toEqual(['2'])
    expect(cercaCoupon(elenco, 'brìvidi').map((c) => c.id)).toEqual(['1'])
    expect(cercaCoupon(elenco, ' ')).toHaveLength(2)
  })
})

describe('usati e visibili', () => {
  const elenco = [coupon({ id: '1' }), coupon({ id: '2', usato_il: '2026-11-01', attivita_id: 'a1' })]

  it('nasconde gli usati finché non si chiede di vederli', () => {
    expect(couponVisibili(elenco, false).map((c) => c.id)).toEqual(['1'])
    expect(couponVisibili(elenco, true)).toHaveLength(2)
    expect(quantiUsati(elenco)).toBe(1)
  })

  it('trova quelli usati in un’attività', () => {
    expect(usatiIn(elenco, { id: 'a1' }).map((c) => c.id)).toEqual(['2'])
    expect(usatiIn(elenco, { id: 'a2' })).toEqual([])
  })
})

describe('daUsarePresto', () => {
  it('conta gli scaduti e quelli che scadono entro un mese, non gli usati né i lontani', () => {
    const elenco = [
      coupon({ id: '1', scadenza: '2026-12-01' }),
      coupon({ id: '2', scadenza: OGGI }),
      coupon({ id: '3', scadenza: '2027-01-10' }),
      coupon({ id: '4', scadenza: '2027-06-01' }),
      coupon({ id: '5', scadenza: '2026-12-20', usato_il: '2026-12-10' }),
      coupon({ id: '6' }),
    ]
    expect(daUsarePresto(elenco, OGGI)).toBe(3)
  })
})

describe('fornitori', () => {
  it('dà i fornitori una volta sola, in ordine', () => {
    const elenco = [
      coupon({ id: '1', fornitore: 'Smartbox' }),
      coupon({ id: '2', fornitore: 'smartbox ' }),
      coupon({ id: '3', fornitore: 'Arese' }),
      coupon({ id: '4' }),
    ]
    expect(fornitori(elenco)).toEqual(['Arese', 'Smartbox'])
  })
})

describe('testoONull', () => {
  it('svuota gli spazi in null', () => {
    expect(testoONull('  ')).toBeNull()
    expect(testoONull(' Smartbox ')).toBe('Smartbox')
  })
})

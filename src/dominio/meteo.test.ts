import { describe, expect, it } from 'vitest'
import { daCodiceMeteo } from './meteo'

describe('daCodiceMeteo', () => {
  it('traduce i codici WMO', () => {
    expect(daCodiceMeteo(0).cielo).toBe('sereno')
    expect(daCodiceMeteo(3)).toEqual({ cielo: 'nuvoloso', intensita: 1 })
    expect(daCodiceMeteo(45).cielo).toBe('nebbia')
    expect(daCodiceMeteo(63).cielo).toBe('pioggia')
    expect(daCodiceMeteo(81).cielo).toBe('pioggia')
    expect(daCodiceMeteo(75)).toEqual({ cielo: 'neve', intensita: 1 })
    expect(daCodiceMeteo(95).cielo).toBe('temporale')
  })

  it('un codice sconosciuto è sereno', () => {
    expect(daCodiceMeteo(42)).toEqual({ cielo: 'sereno', intensita: 0 })
  })
})

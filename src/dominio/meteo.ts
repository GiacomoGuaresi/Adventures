// Il tempo che fa, dai codici di Open-Meteo: per la card Meteo della Valigia
// (docs/09-interfaccia.md). Stessa tabella della Foresta di Projects.

export const CIELI = ['sereno', 'nuvoloso', 'nebbia', 'pioggia', 'temporale', 'neve'] as const
export type Cielo = (typeof CIELI)[number]

export interface Meteo {
  cielo: Cielo
  /** Da 0 a 1: quanto è coperto, quanto piove o nevica. */
  intensita: number
}

/** Il meteo di un codice WMO (quelli di Open-Meteo); i codici sconosciuti sono sereno. */
export function daCodiceMeteo(codice: number): Meteo {
  const tabella: Record<number, Meteo> = {
    0: { cielo: 'sereno', intensita: 0 },
    1: { cielo: 'sereno', intensita: 0.2 },
    2: { cielo: 'nuvoloso', intensita: 0.5 },
    3: { cielo: 'nuvoloso', intensita: 1 },
    45: { cielo: 'nebbia', intensita: 0.7 },
    48: { cielo: 'nebbia', intensita: 1 },
    51: { cielo: 'pioggia', intensita: 0.2 },
    53: { cielo: 'pioggia', intensita: 0.3 },
    55: { cielo: 'pioggia', intensita: 0.4 },
    56: { cielo: 'pioggia', intensita: 0.3 },
    57: { cielo: 'pioggia', intensita: 0.5 },
    61: { cielo: 'pioggia', intensita: 0.4 },
    63: { cielo: 'pioggia', intensita: 0.7 },
    65: { cielo: 'pioggia', intensita: 1 },
    66: { cielo: 'pioggia', intensita: 0.5 },
    67: { cielo: 'pioggia', intensita: 0.8 },
    71: { cielo: 'neve', intensita: 0.4 },
    73: { cielo: 'neve', intensita: 0.7 },
    75: { cielo: 'neve', intensita: 1 },
    77: { cielo: 'neve', intensita: 0.3 },
    80: { cielo: 'pioggia', intensita: 0.5 },
    81: { cielo: 'pioggia', intensita: 0.8 },
    82: { cielo: 'pioggia', intensita: 1 },
    85: { cielo: 'neve', intensita: 0.6 },
    86: { cielo: 'neve', intensita: 1 },
    95: { cielo: 'temporale', intensita: 0.8 },
    96: { cielo: 'temporale', intensita: 0.9 },
    99: { cielo: 'temporale', intensita: 1 },
  }
  return tabella[codice] ?? { cielo: 'sereno', intensita: 0 }
}

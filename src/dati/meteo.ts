// Il meteo da Open-Meteo (gratis, senza chiave), per la Valigia: la ricerca del
// luogo (parte il nome scritto, nient'altro), le previsioni e il clima tipico di
// dove si va, tenuti per un'ora; se non risponde, la card lo dice e basta.

import type { SerieGiornaliere } from '../dominio/meteoViaggio'

const ATTESA_MASSIMA = 8000

/** Un risultato della ricerca del luogo. */
export interface LuogoTrovato {
  nome: string
  /** Regione e paese, per distinguere i nomi uguali. */
  dove: string
  lat: number
  lon: number
}

const DURATA_VIAGGIO = 60 * 60 * 1000
const PREFISSO_VIAGGIO = 'adventures_meteo_viaggio:'

/** Legge da Open-Meteo, con il timeout; null se non risponde o risponde male. */
async function leggi<T>(indirizzo: string): Promise<T | null> {
  try {
    const risposta = await fetch(indirizzo, { signal: AbortSignal.timeout(ATTESA_MASSIMA) })
    return risposta.ok ? ((await risposta.json()) as T) : null
  } catch (errore) {
    console.warn('Meteo non letto', errore)
    return null
  }
}

/** Come `leggi`, ma tiene la risposta per un'ora nella memoria del browser. */
async function leggiRicordando<T>(chiave: string, indirizzo: string): Promise<T | null> {
  try {
    const salvato = window.localStorage.getItem(PREFISSO_VIAGGIO + chiave)
    const ricordo = salvato ? (JSON.parse(salvato) as { letto: number; dati: T }) : null
    if (ricordo && Date.now() - ricordo.letto < DURATA_VIAGGIO) return ricordo.dati
  } catch {
    // Memoria illeggibile: si rilegge.
  }
  const dati = await leggi<T>(indirizzo)
  if (dati) {
    try {
      pulisciVecchi()
      window.localStorage.setItem(PREFISSO_VIAGGIO + chiave, JSON.stringify({ letto: Date.now(), dati }))
    } catch {
      // Senza memoria si rilegge la prossima volta.
    }
  }
  return dati
}

/** Toglie dalla memoria le risposte scadute, così non si accumulano viaggio dopo viaggio. */
function pulisciVecchi() {
  for (let i = window.localStorage.length - 1; i >= 0; i--) {
    const chiave = window.localStorage.key(i)
    if (!chiave?.startsWith(PREFISSO_VIAGGIO)) continue
    try {
      const { letto } = JSON.parse(window.localStorage.getItem(chiave) ?? '{}') as { letto?: number }
      if (!letto || Date.now() - letto >= DURATA_VIAGGIO) window.localStorage.removeItem(chiave)
    } catch {
      window.localStorage.removeItem(chiave)
    }
  }
}

/** I luoghi che si chiamano così, al massimo cinque, con i nomi in italiano; null se Open-Meteo non risponde. */
export async function cercaLuoghi(testo: string): Promise<LuogoTrovato[] | null> {
  const nome = testo.trim()
  if (nome.length < 2) return []
  const dati = await leggi<{
    results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[]
  }>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nome)}&count=5&language=it&format=json`)
  if (!dati) return null
  return (dati.results ?? []).map((r) => ({
    nome: r.name,
    dove: [r.admin1, r.country].filter((p) => p && p !== r.name).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }))
}

const posizione = (lat: number, lon: number) => `latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`

/** Le previsioni giornaliere da `dal` ad `al` (AAAA-MM-GG, entro 16 giorni da oggi), nel fuso del posto. */
export async function previsioniViaggio(lat: number, lon: number, dal: string, al: string) {
  const dati = await leggiRicordando<{ daily: SerieGiornaliere }>(
    `previsioni:${lat.toFixed(3)},${lon.toFixed(3)}:${dal}:${al}`,
    `https://api.open-meteo.com/v1/forecast?${posizione(lat, lon)}` +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max' +
      `&timezone=auto&start_date=${dal}&end_date=${al}`,
  )
  return dati?.daily ?? null
}

/** I dati giornalieri passati da `dal` ad `al`, per il clima tipico. */
export async function archivioClima(lat: number, lon: number, dal: string, al: string) {
  const dati = await leggiRicordando<{ daily: SerieGiornaliere }>(
    `archivio:${lat.toFixed(3)},${lon.toFixed(3)}:${dal}:${al}`,
    `https://archive-api.open-meteo.com/v1/archive?${posizione(lat, lon)}` +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum' +
      `&timezone=auto&start_date=${dal}&end_date=${al}`,
  )
  return dati?.daily ?? null
}

// Le query sui coupon e i cofanetti regalo, tabella `adventures.coupon`
// (docs/08-modello-dati.md). Ordine, ricerca e scadenze stanno nel browser.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { CampiCoupon, Coupon, DatiUso } from '../dominio/tipi'
import { fallita } from './errore'

export class CouponSupabase {
  constructor(private readonly client: SupabaseClient) {}

  async elenco(): Promise<Coupon[]> {
    const { data, error } = await this.client.from('coupon').select('*').order('creato_il', { ascending: false })
    if (error) throw fallita('Coupon non caricati', error)
    return data as Coupon[]
  }

  async crea(campi: CampiCoupon): Promise<Coupon> {
    const { data, error } = await this.client.from('coupon').insert(campi).select().single()
    if (error) throw fallita('Coupon non salvato', error)
    return data as Coupon
  }

  /** Salva i campi del form; `modificato_il` lo aggiorna il trigger. */
  async aggiorna(id: string, campi: CampiCoupon): Promise<Coupon> {
    const { data, error } = await this.client.from('coupon').update(campi).eq('id', id).select().single()
    if (error) throw fallita('Modifica non salvata', error)
    return data as Coupon
  }

  /** Segna usato con il giorno e l'attività, o lo toglie (`null`): è reversibile. */
  async segnaUsato(id: string, dati: DatiUso | null): Promise<Coupon> {
    const campi = dati ?? { usato_il: null, attivita_id: null }
    const { data, error } = await this.client.from('coupon').update(campi).eq('id', id).select().single()
    if (error) throw fallita('Uso non cambiato', error)
    return data as Coupon
  }

  async elimina(id: string): Promise<void> {
    const { error } = await this.client.from('coupon').delete().eq('id', id)
    if (error) throw fallita('Eliminazione non riuscita', error)
  }
}

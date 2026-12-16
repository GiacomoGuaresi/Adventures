// Noi due: Jack e Ale, per le caselle a testa della valigia.

export const PERSONE = ['jack', 'ale'] as const
export type Persona = (typeof PERSONE)[number]

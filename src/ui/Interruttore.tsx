import type { LucideIcon } from 'lucide-react'

interface Props {
  etichetta: string
  icona: LucideIcon
  acceso: boolean
  onCambia: (acceso: boolean) => void
}

/** Un interruttore acceso/spento a pillola, come in Projects: pieno ghiaccio quando è acceso. */
export function Interruttore({ etichetta, icona: Icona, acceso, onCambia }: Props) {
  return (
    <button
      type="button"
      aria-pressed={acceso}
      className={`flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${
        acceso
          ? 'border-transparent bg-ghiaccio font-semibold text-montagna-scura'
          : 'border-bordo bg-white text-testo-tenue hover:bg-fondo'
      }`}
      onClick={() => onCambia(!acceso)}
    >
      <Icona className="size-4" aria-hidden="true" />
      {etichetta}
    </button>
  )
}

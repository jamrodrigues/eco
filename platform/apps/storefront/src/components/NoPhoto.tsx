import MaterialIcon from "./MaterialIcon"

/** Placeholder de "sem foto": fundo neutro, icone e legenda discreta (nao e texto solto). */
export default function NoPhoto({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="img"
      aria-label="Produto sem foto"
      className="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-neutral-100 to-neutral-200 text-neutral-500"
    >
      <MaterialIcon name="two_wheeler" className={compact ? "text-2xl" : "text-5xl"} />
      {!compact && <span className="text-xs font-medium text-muted">Foto em breve</span>}
    </div>
  )
}

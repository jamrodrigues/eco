/**
 * Lógica pura do painel do cliente (/conta): máscaras, endereço compatível
 * com o checkout, abas de pedidos, regras de moedas. Sem React.
 */

const digits = (v: string) => v.replace(/\D/g, "")

export function maskPhone(v: string): string {
  const d = digits(v).slice(0, 11)
  if (d.length === 0) return ""
  if (d.length <= 2) return `(${d}`
  const ddd = d.slice(0, 2)
  const rest = d.slice(2)
  if (d.length <= 6) return `(${ddd}) ${rest}`
  if (d.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`
}

export function maskCep(v: string): string {
  const d = digits(v).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export function isValidCep(v: string): boolean {
  return digits(v).length === 8
}

/**
 * O checkout lê `address_1` como "Rua, Número" (número no fim; ver
 * buildPayerAddress). Bairro vai em metadata.neighborhood e complemento
 * em address_2.
 */
export function buildAddress1(street: string, number: string, noNumber: boolean): string {
  const s = street.trim()
  return `${s}, ${noNumber ? "S/N" : number.trim()}`
}

export function parseAddress1(raw: string | null | undefined): {
  street: string
  number: string
  noNumber: boolean
} {
  const v = (raw ?? "").trim()
  if (!v) return { street: "", number: "", noNumber: false }
  const sn = v.match(/^(.*?)[,\s]+S\/N$/i)
  if (sn) return { street: sn[1].trim(), number: "", noNumber: true }
  const m = v.match(/^(.*?)[,\s]+([0-9]+[A-Za-z]?)$/)
  if (m) return { street: m[1].trim(), number: m[2], noNumber: false }
  return { street: v, number: "", noNumber: false }
}

export const ORDER_TABS = [
  { key: "all", label: "Todos" },
  { key: "awaiting", label: "Aguardando pagamento" },
  { key: "paid", label: "Pago" },
  { key: "refunded", label: "Reembolsado" },
  { key: "canceled", label: "Cancelado" },
] as const

export type OrderTabKey = (typeof ORDER_TABS)[number]["key"]

const PAYMENT_LABELS: Record<string, string> = {
  not_paid: "Aguardando pagamento",
  awaiting: "Aguardando pagamento",
  // Pix e boleto "autorizam" na hora e so viram "captured" quando o pagamento cai:
  // authorized = ainda nao pago. Cartao ja nasce captured.
  authorized: "Aguardando pagamento",
  partially_authorized: "Aguardando pagamento",
  captured: "Pago",
  partially_captured: "Parcialmente pago",
  partially_refunded: "Parcialmente reembolsado",
  refunded: "Reembolsado",
  canceled: "Cancelado",
  requires_action: "Ação necessária",
}

/** Rotulo pt-BR do pagamento do pedido (pedido cancelado mostra Cancelado). */
export function paymentStatusLabel(order: { status: string; payment_status: string }): string {
  if (order.status === "canceled") return "Cancelado"
  return PAYMENT_LABELS[order.payment_status] ?? "Status do pagamento indisponível"
}

/** Só os status que o backend expõe em /store/orders (status e payment_status). */
export function orderMatchesTab(
  order: { status: string; payment_status: string },
  tab: OrderTabKey
): boolean {
  const p = order.payment_status
  switch (tab) {
    case "awaiting":
      return p === "not_paid" || p === "awaiting" || p === "authorized" || p === "partially_authorized"
    case "paid":
      return p === "captured" || p === "partially_captured"
    case "refunded":
      return p === "refunded" || p === "partially_refunded"
    case "canceled":
      return order.status === "canceled" || p === "canceled"
    default:
      return true
  }
}

export function coinsToBRL(coins: number, coinsPerReal: number): number {
  if (!coinsPerReal) return 0
  return coins / coinsPerReal
}

export type LedgerLike = { amount: number; expires_at: string | null }

export function filterLedger<T extends { amount: number }>(
  ledger: T[],
  kind: "all" | "earned" | "spent"
): T[] {
  if (kind === "earned") return ledger.filter((t) => t.amount > 0)
  if (kind === "spent") return ledger.filter((t) => t.amount < 0)
  return ledger
}

export function nextExpiration(ledger: LedgerLike[], now: Date = new Date()): string | null {
  const dates = ledger
    .filter((t) => t.amount > 0 && t.expires_at && new Date(t.expires_at) > now)
    .map((t) => t.expires_at as string)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())
  return dates[0] ?? null
}

export type ProfileForm = { first_name: string; last_name: string; phone: string; gender: string; birth_date: string }

export function isProfileDirty(initial: ProfileForm, current: ProfileForm): boolean {
  const n = (v: string) => v.trim()
  return (
    n(initial.first_name) !== n(current.first_name) ||
    n(initial.last_name) !== n(current.last_name) ||
    digits(initial.phone) !== digits(current.phone) ||
    initial.gender !== current.gender ||
    initial.birth_date !== current.birth_date
  )
}

/**
 * Metadata do perfil. O Medusa MESCLA metadata: chave ausente não apaga,
 * mas valor "" remove a chave (mergeMetadata do core). Por isso gender e
 * birth_date vão sempre, com "" quando vazios.
 */
export function buildProfileMetadata(
  existing: Record<string, unknown> | null | undefined,
  form: { gender: string; birth_date: string }
): Record<string, unknown> {
  return { ...(existing || {}), gender: form.gender || "", birth_date: form.birth_date || "" }
}

/** O razao pode ficar negativo (estorno de cashback ja gasto): a tela mostra 0 e avisa. */
export function coinsBalanceView(balance: number): { shown: number; owes: boolean } {
  return balance < 0 ? { shown: 0, owes: true } : { shown: balance, owes: false }
}

/** Botao de simular Pix: so em desenvolvimento ou com liberacao explicita (demo). */
export function isPixSimulationEnabled(env: {
  NODE_ENV?: string
  NEXT_PUBLIC_ALLOW_PIX_SIMULATION?: string
}): boolean {
  return env.NODE_ENV === "development" || env.NEXT_PUBLIC_ALLOW_PIX_SIMULATION === "true"
}

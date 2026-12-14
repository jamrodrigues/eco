import { fromMinor } from "../../lib/money"

/**
 * Planejamento PURO da migração de preços (centavos -> reais). Sem I/O:
 * o script lê do Medusa, chama estas funções e só então grava.
 */

import { PRICE_UNIT_KEY, PRICE_UNIT_MAJOR } from "../../lib/price-unit"
export { PRICE_UNIT_KEY, PRICE_UNIT_MAJOR }

export type PriceRow = {
  id: string
  amount: number | string | null
  currency_code?: string | null
  price_set_id?: string | null
  price_list_id?: string | null
}

export type PriceUpdate = { id: string; label: string; before: number; after: number }
export type PriceSkip = { id: string; label: string; reason: string }

/** Já migrado? (marcador em store.metadata) */
export function alreadyMigrated(metadata: Record<string, unknown> | null | undefined): boolean {
  return metadata?.[PRICE_UNIT_KEY] === PRICE_UNIT_MAJOR
}

export function planPriceMigration(
  prices: PriceRow[],
  labelOf: (p: PriceRow) => string
): { updates: PriceUpdate[]; skipped: PriceSkip[] } {
  const updates: PriceUpdate[] = []
  const skipped: PriceSkip[] = []
  for (const p of prices) {
    const label = labelOf(p)
    if ((p.currency_code ?? "brl").toLowerCase() !== "brl") {
      skipped.push({ id: p.id, label, reason: `moeda ${p.currency_code} fora do escopo` })
      continue
    }
    const before = p.amount === null || p.amount === undefined || p.amount === "" ? NaN : Number(p.amount)
    if (!Number.isFinite(before)) {
      skipped.push({ id: p.id, label, reason: "valor inválido" })
      continue
    }
    if (!Number.isInteger(before)) {
      // Centavos são inteiros; um valor com casas decimais já parece estar em reais.
      skipped.push({ id: p.id, label, reason: "valor fracionário (parece já estar em reais)" })
      continue
    }
    updates.push({ id: p.id, label, before, after: fromMinor(before) })
  }
  return { updates, skipped }
}

export type PromotionLike = {
  id: string
  code?: string | null
  application_method?: { type?: string | null; value?: number | string | null; currency_code?: string | null } | null
}

/** Promoções de valor fixo (R$ de desconto) guardam o valor em centavos. Percentuais ficam. */
export function planPromotionMigration(promotions: PromotionLike[]): {
  updates: { id: string; label: string; before: number; after: number }[]
  skipped: { id: string; label: string; reason: string }[]
} {
  const updates: { id: string; label: string; before: number; after: number }[] = []
  const skipped: { id: string; label: string; reason: string }[] = []
  for (const pr of promotions) {
    const label = `promoção ${pr.code ?? pr.id}`
    const am = pr.application_method
    if (!am || am.type !== "fixed") {
      skipped.push({ id: pr.id, label, reason: "não é valor fixo" })
      continue
    }
    const before = Number(am.value)
    if (!Number.isFinite(before) || !Number.isInteger(before)) {
      skipped.push({ id: pr.id, label, reason: "valor inválido ou fracionário" })
      continue
    }
    updates.push({ id: pr.id, label, before, after: fromMinor(before) })
  }
  return { updates, skipped }
}

/** Carrinhos a apagar: abertos (sem completed_at) e ainda nao apagados. */
export function planCartDeletion(
  carts: { id: string; completed_at?: unknown; deleted_at?: unknown }[]
): string[] {
  return carts.filter((c) => !c.completed_at && !c.deleted_at).map((c) => c.id)
}

/**
 * Devolve as moedas resgatadas por carrinhos abertos que serao apagados.
 * Idempotente: o saldo liquido vem do razao (depois do estorno vira 0).
 * `apply=false` so lista. Carrinho sem cliente nao resgata moedas.
 */
export async function refundOpenCartCoins(input: {
  carts: { id: string; customer_id?: string | null }[]
  getNet: (customerId: string, cartId: string) => Promise<number>
  undo: (customerId: string, cartId: string, coins: number) => Promise<unknown>
  apply: boolean
}): Promise<{ carts: number; coins: number; items: { cart_id: string; customer_id: string; coins: number }[] }> {
  const items: { cart_id: string; customer_id: string; coins: number }[] = []
  for (const c of input.carts) {
    if (!c.customer_id) continue
    const net = await input.getNet(c.customer_id, c.id)
    if (net <= 0) continue
    items.push({ cart_id: c.id, customer_id: c.customer_id, coins: net })
    if (input.apply) await input.undo(c.customer_id, c.id, net)
  }
  return { carts: items.length, coins: items.reduce((s, i) => s + i.coins, 0), items }
}

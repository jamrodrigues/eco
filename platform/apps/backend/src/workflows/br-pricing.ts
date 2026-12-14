/**
 * Cálculo puro do total BR (sem container, sem I/O) para ser testável.
 *
 * Regras de negócio:
 * - Frete NUNCA é zerado por flag do cliente. O frete grátis existe só
 *   porque a opção de retirada na loja (na demo, code "pickup_matriz") custa R$ 0,00
 *   no próprio Medusa; aqui o frete entra como o carrinho o calcula.
 * - Pix: 10% fixo, definido no servidor, sobre o subtotal cheio dos itens.
 */

import { toMinor, fromMinor } from "../lib/money"

export const PIX_DISCOUNT_PERCENT = 10

export type BrPricingBreakdown = {
  item_total: number
  shipping_total: number
  coins_discount: number
  pix_discount: number
  total: number
}

export function computeBrPricing(input: {
  itemTotal: number
  itemSubtotal: number
  shippingTotal: number
  coinsDiscount: number
  pixSelected: boolean
}): BrPricingBreakdown {
  const pixDiscount = input.pixSelected
    ? Math.round((input.itemSubtotal * PIX_DISCOUNT_PERCENT) / 100)
    : 0
  const total = Math.max(
    0,
    input.itemTotal + input.shippingTotal - input.coinsDiscount - pixDiscount
  )
  return {
    item_total: input.itemTotal,
    shipping_total: input.shippingTotal,
    coins_discount: input.coinsDiscount,
    pix_discount: pixDiscount,
    total,
  }
}

/**
 * Interpreta `coins_to_redeem` vindo do cliente. Aceita undefined/null
 * (= 0) e números; qualquer outro tipo (string, objeto...) é rejeitado.
 * NaN/Infinity viram 0, decimal é arredondado para baixo, negativo vira 0.
 */
export function parseCoinsRequest(
  value: unknown
): { ok: true; value: number } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: 0 }
  if (typeof value !== "number") return { ok: false }
  if (!Number.isFinite(value)) return { ok: true, value: 0 }
  return { ok: true, value: Math.max(0, Math.floor(value)) }
}

/**
 * Plano de resgate de moedas de UM carrinho. `netRedeemed` é o que este
 * carrinho realmente resgatou segundo o razão (não o que o cliente ou o
 * metadata do carrinho dizem). Nunca devolve mais do que `netRedeemed`
 * e nunca resgata acima do teto.
 */
export function planCoinsChange(input: {
  requested: number
  maxPerOrder: number
  netRedeemed: number
}): { target: number; redeem: number; undo: number } {
  const net = Math.max(0, Math.floor(input.netRedeemed) || 0)
  const requested = Math.max(0, Math.floor(input.requested) || 0)
  const target = Math.min(requested, Math.max(0, input.maxPerOrder))
  if (target > net) return { target, redeem: target - net, undo: 0 }
  if (target < net) return { target, redeem: 0, undo: net - target }
  return { target, redeem: 0, undo: 0 }
}

/** Saldo líquido resgatado por um carrinho a partir dos lançamentos do razão. */
export function netRedeemedFromLedger(
  transactions: { type: string; amount: number; reference_id: string | null }[],
  cartId: string
): number {
  const sum = transactions
    .filter(
      (t) =>
        t.reference_id === cartId &&
        (t.type === "redeemed" ||
          (t.type === "manual_admin_adjust" && t.amount > 0))
    )
    .reduce((acc, t) => acc + t.amount, 0)
  return Math.max(0, -sum)
}

type CreditLineLike = {
  id: string
  reference?: string | null
  amount?: number | string | null
  metadata?: Record<string, any> | null
}

export const BR_CREDIT_LINE_REFERENCE = "br_discounts"

/** Credit lines gravadas por este servidor (não confiar em metadata do carrinho). */
export function brCreditLines<T extends CreditLineLike>(lines: T[] | null | undefined): T[] {
  return (lines ?? []).filter((l) => l.reference === BR_CREDIT_LINE_REFERENCE)
}

export class BrDiscountsError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

/** Carrinho já finalizado não pode mais mexer em moedas nem descontos. */
export function assertCartOpen(cart: { completed_at?: unknown }) {
  if (cart.completed_at) {
    throw new BrDiscountsError("Este carrinho já foi finalizado.", 400)
  }
}

/**
 * Mexer em moedas (resgatar ou estornar) exige cliente autenticado dono do
 * carrinho. Só Pix, sem moedas, pode ser feito por visitante.
 */
export function assertCoinsAccess(input: {
  coinsTouched: boolean
  actorId?: string | null
  cartCustomerId?: string | null
}) {
  if (!input.coinsTouched) return
  if (!input.actorId) {
    throw new BrDiscountsError("Entre na sua conta para usar moedas.", 401)
  }
  if (!input.cartCustomerId || input.cartCustomerId !== input.actorId) {
    throw new BrDiscountsError("Este carrinho não pertence à sua conta.", 403)
  }
}

const isPixProvider = (id: string) => /_pix(_|$)/.test(id)

/**
 * Confere as credit lines "br_discounts" contra o carrinho VIVO, no momento
 * de completar. A credit line é um valor fixo gravado no br-discounts; se os
 * itens mudarem depois (ex.: 20 unidades -> 1) ela fica obsoleta e daria
 * desconto indevido. Recalcula o máximo permitido agora:
 *  - Pix só conta se as payment sessions são todas Pix (ou, sem sessions,
 *    quando o total é <= 0, i.e. moedas/descontos cobrem tudo);
 *  - moedas = o que o razão diz que ESTE carrinho resgatou.
 * Recusa se a soma das credit lines passar do permitido (+ tolerância).
 * Valores em CENTAVOS (unidade interna). O que vem do Medusa (reais) passa
 * por `checkBrDiscountsConsistencyMajor`.
 */
export function checkBrDiscountsConsistency(input: {
  creditLines: CreditLineLike[] | null | undefined
  itemTotal: number
  itemSubtotal: number
  shippingTotal: number
  coinsDiscount: number
  providerIds: string[]
  cartTotal: number
  tolerance?: number
}): { ok: boolean; applied: number; allowed: number } {
  const applied = brCreditLines(input.creditLines).reduce(
    (sum, l) => sum + (Number(l.amount) || 0),
    0
  )
  const pixSelected =
    input.providerIds.length > 0
      ? input.providerIds.every(isPixProvider)
      : input.cartTotal <= 0
  const expected = computeBrPricing({
    itemTotal: input.itemTotal,
    itemSubtotal: input.itemSubtotal,
    shippingTotal: input.shippingTotal,
    coinsDiscount: Math.max(0, input.coinsDiscount),
    pixSelected,
  })
  const allowed = expected.pix_discount + expected.coins_discount
  return { ok: applied <= allowed + (input.tolerance ?? 1), applied, allowed }
}

/**
 * Fronteira com o Medusa: carrinho e credit lines vêm em REAIS; as moedas
 * (já em centavos, vindas do razão) entram como estão. Converte tudo para
 * centavos inteiros e delega ao cálculo puro.
 */
export function checkBrDiscountsConsistencyMajor(input: {
  creditLines: CreditLineLike[] | null | undefined
  itemTotal: number
  itemSubtotal: number
  shippingTotal: number
  /** Centavos (o razão de moedas não conhece reais). */
  coinsDiscountMinor: number
  providerIds: string[]
  cartTotal: number
}): { ok: boolean; applied: number; allowed: number } {
  return checkBrDiscountsConsistency({
    creditLines: (input.creditLines ?? []).map((l) => ({ ...l, amount: toMinor(l.amount) })),
    itemTotal: toMinor(input.itemTotal),
    itemSubtotal: toMinor(input.itemSubtotal),
    shippingTotal: toMinor(input.shippingTotal),
    coinsDiscount: input.coinsDiscountMinor,
    providerIds: input.providerIds,
    cartTotal: toMinor(input.cartTotal),
  })
}

/**
 * Fronteira de escrita: calcula em centavos e devolve o breakdown em REAIS
 * (formato que o Medusa/credit line, o metadata e o storefront usam).
 * `coinsDiscountMinor` vem do razão de moedas, em centavos.
 */
export function computeBrPricingMajor(input: {
  itemTotal: number
  itemSubtotal: number
  shippingTotal: number
  coinsDiscountMinor: number
  pixSelected: boolean
}): BrPricingBreakdown & { total_discount: number } {
  const b = computeBrPricing({
    itemTotal: toMinor(input.itemTotal),
    itemSubtotal: toMinor(input.itemSubtotal),
    shippingTotal: toMinor(input.shippingTotal),
    coinsDiscount: input.coinsDiscountMinor,
    pixSelected: input.pixSelected,
  })
  return {
    item_total: fromMinor(b.item_total),
    shipping_total: fromMinor(b.shipping_total),
    coins_discount: fromMinor(b.coins_discount),
    pix_discount: fromMinor(b.pix_discount),
    total: fromMinor(b.total),
    total_discount: fromMinor(b.coins_discount + b.pix_discount),
  }
}

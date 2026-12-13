/**
 * Lógica pura de totais do checkout (sem rede, sem React), testável.
 * A fonte de verdade dos valores é o backend: `POST /store/carts/:id/
 * br-discounts` devolve `BrPricing` (moedas e Pix 10% sobre o subtotal).
 * O frete vem da shipping option escolhida; só a retirada na loja custa
 * R$ 0,00. Nada aqui calcula desconto por conta própria.
 */

export type PricingLike = {
  item_total: number
  shipping_total: number
  coins_discount: number
  pix_discount: number
  total: number
}

/** Linha "Frete": grátis apenas quando o valor do frete é de fato zero. */
export function shippingView(
  cartShippingTotal: number,
  pricing: PricingLike | null
): { amount: number; free: boolean } {
  const amount = pricing ? pricing.shipping_total : cartShippingTotal
  return { amount, free: amount === 0 }
}

/** Linha "Desconto Pix": aparece sempre que o Pix está selecionado. */
export function pixLine(
  pricing: PricingLike | null,
  method: string
): { show: boolean; amount: number } {
  return { show: method === "pix", amount: pricing?.pix_discount ?? 0 }
}

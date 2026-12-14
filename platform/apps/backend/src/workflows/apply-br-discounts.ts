import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createCartCreditLinesWorkflow,
  deleteCartCreditLinesWorkflow,
} from "@medusajs/medusa/core-flows"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import {
  coinsToCents,
  getSettings,
  getNetRedeemedForCart,
  applyCoinsForCart,
} from "../modules/store-coins/ledger"
import {
  computeBrPricingMajor,
  assertCartOpen,
  assertCoinsAccess,
  brCreditLines,
  type BrPricingBreakdown,
} from "./br-pricing"

export type { BrPricingBreakdown }

export type ApplyBrDiscountsInput = {
  cart_id: string
  coins_to_redeem?: number
  is_pix_selected?: boolean
  /** Cliente autenticado da requisição (req.auth_context.actor_id), se houver. */
  actor_id?: string | null
}

type BrDiscountsState = {
  coins_redeemed: number
  credit_line_ids: string[]
}

/**
 * Descontos BR sobre o carrinho: moedas (carteira do cliente, validadas
 * no servidor) e desconto Pix (10% fixo no servidor). O frete NÃO é
 * alterado aqui: só a opção de retirada na loja tem frete R$ 0,00 (preço
 * da própria shipping option). Cupom de loja nativo (Promotion), se
 * existir, já vem líquido em cart.item_total.
 *
 * Moedas + Pix viram um Cart Credit Line real (reference "br_discounts")
 * por cima do total nativo, para cart.total bater com o resumo.
 *
 * Nada que decide preço, moedas ou validação vem do metadata do carrinho
 * (o cliente consegue escrever nele): o que o carrinho já resgatou vem do
 * razão de moedas e as credit lines anteriores vêm do próprio carrinho.
 * Idempotente quanto a moedas: só debita/credita a diferença. Todo o fluxo
 * roda sob lock por carrinho (Modules.LOCKING), para duas chamadas
 * simultâneas não estornarem/resgatarem duas vezes nem criarem 2 credit lines.
 */
export async function applyBrDiscounts(
  container: MedusaContainer,
  input: ApplyBrDiscountsInput
): Promise<BrPricingBreakdown> {
  const locking = container.resolve(Modules.LOCKING)
  return locking.execute(`br-discounts:${input.cart_id}`, () => run(container, input), {
    timeout: 15,
  })
}

async function run(
  container: MedusaContainer,
  input: ApplyBrDiscountsInput
): Promise<BrPricingBreakdown> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const cartModuleService = container.resolve(Modules.CART)
  const storeCoinsService: any = container.resolve(STORE_COINS_MODULE)
  const settings = await getSettings(storeCoinsService)

  const cart = await cartModuleService.retrieveCart(input.cart_id, {
    relations: ["items", "shipping_methods"],
  })
  // Dentro do lock: um pedido já finalizado não pode ter moedas estornadas.
  assertCartOpen(cart)

  // cart.item_total/item_subtotal já vêm líquidos/brutos de qualquer
  // Promotion nativa aplicada — testado via medusa exec que o module
  // service popula esses campos corretamente, não só a Store API.
  // item.unit_price continua cru (não usar para total).
  // O Medusa devolve REAIS; computeBrPricingMajor converte para centavos,
  // calcula e devolve o breakdown em reais.
  const itemTotal = Number(cart.item_total)
  const itemSubtotal = Number(cart.item_subtotal)
  const shippingTotal = Number(cart.shipping_total)

  const requested = input.coins_to_redeem ?? 0
  const netRedeemed = cart.customer_id
    ? await getNetRedeemedForCart(storeCoinsService, cart.customer_id, cart.id)
    : 0
  // Resgatar ou estornar moedas exige o dono logado; só Pix pode ser anônimo.
  assertCoinsAccess({
    coinsTouched: requested > 0 || netRedeemed > 0,
    actorId: input.actor_id,
    cartCustomerId: cart.customer_id,
  })

  let actualRedeemed = 0
  if (cart.customer_id) {
    actualRedeemed = await applyCoinsForCart(storeCoinsService, {
      customerId: cart.customer_id,
      cartId: cart.id,
      requested,
      maxPerOrder: settings.max_redeem_per_order,
    })
  }
  const coinsDiscount = cart.customer_id ? Math.max(0, coinsToCents(actualRedeemed, settings)) : 0

  const { total_discount: totalDiscount, ...breakdown } = computeBrPricingMajor({
    itemTotal,
    itemSubtotal,
    shippingTotal,
    coinsDiscountMinor: coinsDiscount,
    pixSelected: input.is_pix_selected === true,
  })

  // Remove as credit lines "br_discounts" que o PRÓPRIO carrinho tem hoje
  // (lidas do banco, nunca ids vindos do metadata).
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "credit_lines.id", "credit_lines.reference"],
    filters: { id: input.cart_id },
  })
  const previousIds = brCreditLines((carts[0] as any)?.credit_lines).map((l) => l.id)
  if (previousIds.length) {
    await deleteCartCreditLinesWorkflow(container).run({ input: { id: previousIds } })
  }

  // Promoção nativa já está embutida em cart.item_total; a credit line
  // cobre só o que o Medusa não sabe (moedas e Pix).

  let newCreditLineIds: string[] = []
  if (totalDiscount > 0) {
    // createEntitiesStep internamente faz `data.length ? ... : []` — o
    // input PRECISA ser um array, apesar do docstring oficial do
    // workflow mostrar um objeto único (testado via medusa exec:
    // objeto único silenciosamente cria zero credit lines, sem erro).
    const { result: creditLines } = await createCartCreditLinesWorkflow(container).run({
      input: [
        {
          cart_id: input.cart_id,
          amount: totalDiscount,
          reference: "br_discounts",
          reference_id: input.cart_id,
          // Gravado só pelo servidor: o guard do Pix lê o pix_discount daqui.
          metadata: { breakdown },
        },
      ] as any,
    })
    newCreditLineIds = (creditLines || []).map((cl: any) => cl.id)
  }

  // Só dica de UI para o storefront (o backend nunca lê isto).
  const nextState: BrDiscountsState = {
    coins_redeemed: actualRedeemed,
    credit_line_ids: newCreditLineIds,
  }
  await cartModuleService.updateCarts(input.cart_id, {
    metadata: { ...cart.metadata, br_pricing: breakdown, br_discounts_state: nextState },
  })

  return breakdown
}

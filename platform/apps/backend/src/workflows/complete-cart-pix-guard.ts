import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import {
  coinsToCents,
  getNetRedeemedForCart,
  getSettings,
} from "../modules/store-coins/ledger"
import { checkBrDiscountsConsistencyMajor } from "./br-pricing"
import { checkManualPaymentAllowed } from "./manual-payment"
import { checkPriceUnit } from "../lib/price-unit"

/**
 * Trava no servidor ao completar o carrinho: as credit lines "br_discounts"
 * (moedas + Pix) são conferidas contra o carrinho VIVO. Assim:
 *  - Pix marcado com cartão/boleto é recusado;
 *  - linha obsoleta (itens reduzidos depois do br-discounts) é recusada,
 *    inclusive no caso total <= 0 sem payment session.
 * Também recusa pagamento manual (pp_system_default) na Store API.
 * Usa só dados do servidor: totais do carrinho (completeCartFields), credit
 * lines e razão de moedas (via container do hook). Nada do metadata do
 * carrinho, que o cliente escreve.
 */
completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  const c = cart as any
  const providerIds: string[] = (c?.payment_collection?.payment_sessions ?? []).map(
    (s: any) => String(s.provider_id)
  )

  // Pagamento manual nunca na Store API (so balcao, que nao usa este fluxo).
  const manual = checkManualPaymentAllowed({ providerIds })
  if (!manual.ok) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, manual.message!)
  }

  // Janela de migracao de preco (centavos -> reais): sem o marcador
  // store.metadata.price_unit="major" nao fecha pedido (cobraria 100x).
  const storeService: any = container.resolve(Modules.STORE)
  const [store] = await storeService.listStores({}, { take: 1 })
  const unit = checkPriceUnit(store?.metadata)
  if (!unit.ok) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, unit.message!)
  }

  let customerId: string | undefined = c?.customer_id
  if (!customerId) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "cart",
      fields: ["id", "customer_id"],
      filters: { id: c.id },
    })
    customerId = (data[0] as any)?.customer_id ?? undefined
  }

  let coinsDiscount = 0
  if (customerId) {
    const coins: any = container.resolve(STORE_COINS_MODULE)
    const settings = await getSettings(coins)
    const net = await getNetRedeemedForCart(coins, customerId, c.id)
    coinsDiscount = coinsToCents(net, settings)
  }

  const result = checkBrDiscountsConsistencyMajor({
    creditLines: c?.credit_lines,
    itemTotal: Number(c?.item_total),
    itemSubtotal: Number(c?.item_subtotal),
    shippingTotal: Number(c?.shipping_total),
    coinsDiscountMinor: coinsDiscount,
    providerIds,
    cartTotal: Number(c?.total),
  })
  if (!result.ok) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Os descontos do pedido mudaram. Atualize o carrinho e tente de novo."
    )
  }
})

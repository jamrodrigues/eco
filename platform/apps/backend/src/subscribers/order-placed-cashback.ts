import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import { creditOrderCashback } from "../modules/store-coins/order-coins"

/**
 * order.placed: so credita se o pagamento JA estiver capturado (cartao captura
 * ao completar o carrinho). Pix/boleto pendentes nao rendem moedas aqui; o credito
 * acontece em payment-captured-cashback.ts quando o webhook confirma. Idempotente
 * por pedido (reference_id = order id).
 */
export default async function orderPlacedCashbackHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await creditOrderCashback(
    {
      query: container.resolve(ContainerRegistrationKeys.QUERY),
      orderService: container.resolve(Modules.ORDER),
      coinService: container.resolve(STORE_COINS_MODULE),
      locking: container.resolve(Modules.LOCKING),
    },
    data.id
  )
}

export const config: SubscriberConfig = {
  event: "order.placed",
}

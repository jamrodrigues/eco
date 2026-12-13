import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import { cartIdOfOrder, reverseOrderCoinsLocked } from "../modules/store-coins/order-coins"

/**
 * order.canceled: estorna o cashback ja creditado e devolve as moedas resgatadas
 * no carrinho do pedido. Idempotente (ver reverseOrderCoins).
 */
export default async function orderCanceledCoinsHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderService: any = container.resolve(Modules.ORDER)
  const order = await orderService.retrieveOrder(data.id)
  if (!order?.customer_id) return
  await reverseOrderCoinsLocked(container.resolve(Modules.LOCKING), container.resolve(STORE_COINS_MODULE), {
    orderId: order.id,
    cartId: await cartIdOfOrder(query, order.id),
    customerId: order.customer_id,
  })
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}

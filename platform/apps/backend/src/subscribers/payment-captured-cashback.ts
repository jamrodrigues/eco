import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import { creditOrderCashback, orderIdFromPayment } from "../modules/store-coins/order-coins"

/**
 * payment.captured (emitido por capturePaymentWorkflow, que o webhook do Mercado
 * Pago aciona via processPaymentWorkflow quando o Pix e confirmado): credita o
 * cashback do pedido. Payload: { id: <payment id> }.
 */
export default async function paymentCapturedCashbackHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderId = await orderIdFromPayment(query, data.id)
  if (!orderId) return // pagamento ainda sem pedido; order.placed cobre esse caso
  await creditOrderCashback(
    {
      query,
      orderService: container.resolve(Modules.ORDER),
      coinService: container.resolve(STORE_COINS_MODULE),
      locking: container.resolve(Modules.LOCKING),
    },
    orderId
  )
}

export const config: SubscriberConfig = {
  event: "payment.captured",
}

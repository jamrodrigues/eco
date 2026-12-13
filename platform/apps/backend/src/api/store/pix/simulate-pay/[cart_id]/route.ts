import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { pixStatusEmitter } from "../../../../pix-status/[order_id]/emitter"

/**
 * POST /store/pix/simulate-pay/:cart_id
 *
 * Simulação local de pagamento Pix para desenvolvimento sem chaves do
 * Pagar.me: marca o carrinho como pago e dispara o mesmo evento que o
 * webhook real emitiria (@BackendMedusa, Fase 1).
 *
 * SEGURANCA: sem auth, qualquer um marcaria qualquer carrinho como pago.
 * Fechada por padrao: so libera com NODE_ENV development/test ou
 * ALLOW_PIX_SIMULATION=true (demo, explicito); NODE_ENV ausente tambem bloqueia.
 * So grava metadata.pix_status e emite o evento de UI: nao captura pagamento
 * nem credita moedas (nada no backend le pix_status).
 */
export function isPixSimulationAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.NODE_ENV === "development" ||
    env.NODE_ENV === "test" ||
    env.ALLOW_PIX_SIMULATION === "true"
  )
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isPixSimulationAllowed()) {
    return res.status(404).json({ message: "Not found" })
  }
  const { cart_id } = req.params
  const cartModuleService = req.scope.resolve(Modules.CART)

  const cart = await cartModuleService.retrieveCart(cart_id)
  await cartModuleService.updateCarts(cart_id, {
    metadata: { ...cart.metadata, pix_status: "paid" },
  })

  pixStatusEmitter.emit(cart_id, { status: "paid", cart_id })

  res.status(200).json({ cart_id, status: "paid", simulated: true })
}

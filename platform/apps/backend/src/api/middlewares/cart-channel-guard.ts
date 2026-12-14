import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * POST /store/carts/:id: o Medusa nao confere a publishable key ao atualizar o
 * carrinho, entao o cliente poderia mover o carrinho para outro canal (ex.: PDV).
 * Recusa qualquer sales_channel_id diferente do canal atual do carrinho.
 */
export async function cartChannelGuard(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const requested = (req.body as { sales_channel_id?: unknown } | undefined)?.sales_channel_id
  if (requested === undefined || requested === null) return next()

  const cartService: any = req.scope.resolve(Modules.CART)
  const cart = await cartService.retrieveCart(req.params.id, { select: ["id", "sales_channel_id"] })
  if (cart?.sales_channel_id && requested === cart.sales_channel_id) return next()

  return res.status(400).json({
    type: "invalid_data",
    message: "Não é permitido alterar o canal de vendas do carrinho.",
  })
}

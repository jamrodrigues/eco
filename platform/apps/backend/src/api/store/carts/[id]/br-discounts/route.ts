import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { applyBrDiscounts } from "../../../../../workflows/apply-br-discounts"
import { BrDiscountsError, parseCoinsRequest } from "../../../../../workflows/br-pricing"

type Body = {
  coins_to_redeem?: number
  is_pix_selected?: boolean
}

/**
 * POST /store/carts/:id/br-discounts
 *
 * Aplica moedas e desconto Pix (10% fixo no servidor) sobre o carrinho e
 * retorna o detalhamento. Só lê coins_to_redeem e is_pix_selected do corpo:
 * frete e percentual de Pix nunca vêm do cliente. Autenticação opcional
 * (middlewares.ts): mexer em moedas exige cliente logado dono do carrinho.
 */
export async function POST(req: MedusaRequest<Body>, res: MedusaResponse) {
  const { id } = req.params
  const coins = parseCoinsRequest(req.body?.coins_to_redeem)
  if (!coins.ok) {
    return res.status(400).json({ message: "coins_to_redeem deve ser um número." })
  }
  const actorId =
    (req as unknown as { auth_context?: { actor_id?: string } }).auth_context?.actor_id ?? null
  try {
    const breakdown = await applyBrDiscounts(req.scope, {
      cart_id: id,
      coins_to_redeem: coins.value,
      is_pix_selected: req.body?.is_pix_selected === true,
      actor_id: actorId,
    })
    res.status(200).json({ cart_id: id, br_pricing: breakdown })
  } catch (error: any) {
    const status = error instanceof BrDiscountsError ? error.status : 400
    res.status(status).json({ message: error.message })
  }
}

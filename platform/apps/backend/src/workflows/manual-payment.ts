/**
 * Pagamento manual (pp_system_default) nunca vale na Store API. O PDV real
 * (admin/pdv/checkout) nao usa carrinho nem completeCartWorkflow, e o canal do
 * carrinho e editavel pelo cliente, entao nao serve de criterio. O provedor
 * continua na regiao (por regiao no Medusa); o bloqueio e no complete do
 * carrinho (hook validate em complete-cart-pix-guard.ts). Draft orders do admin
 * nao passam por esse hook.
 */
export const MANUAL_PAYMENT_PROVIDER = "pp_system_default"

export function checkManualPaymentAllowed(input: { providerIds: string[] }): {
  ok: boolean
  message?: string
} {
  if (!input.providerIds.includes(MANUAL_PAYMENT_PROVIDER)) return { ok: true }
  return {
    ok: false,
    message: "Esta forma de pagamento só vale no balcão da loja. Escolha Pix ou cartão.",
  }
}

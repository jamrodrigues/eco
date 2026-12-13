import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { STORE_COINS_MODULE } from "../../../../../modules/store-coins"
import { getBalance, getSettings, listLedger } from "../../../../../modules/store-coins/ledger"

/**
 * GET /store/customers/me/coins — saldo + extrato do cliente autenticado.
 * Rota protegida via middlewares.ts (authenticate('customer', ['bearer'])),
 * mesmo padrão do GET /store/carts/:id/coins (que existe só pro funil de
 * checkout sem login ainda ativo) -- esta aqui é a versão "com sessão real"
 * pra página /conta, usando req.auth_context.actor_id (nunca um customer_id
 * vindo do client).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const storeCoinsService: any = req.scope.resolve(STORE_COINS_MODULE)
  const customerId = (req as unknown as { auth_context?: { actor_id?: string } }).auth_context
    ?.actor_id

  if (!customerId) {
    return res.status(401).json({ message: "Sessão de cliente inválida." })
  }

  const [balance, ledger, settings] = await Promise.all([
    getBalance(storeCoinsService, customerId),
    listLedger(storeCoinsService, customerId, 100),
    // getSettings cria a linha default se faltar; numa corrida de criação
    // pode falhar. Saldo e extrato não dependem disso: omite `settings`.
    getSettings(storeCoinsService).catch(() => null),
  ])

  // `settings`: regras públicas do programa (valor da moeda, limite por
  // pedido, validade) para a /conta mostrar os números reais, não fixos.
  res.status(200).json({
    coins_balance: balance,
    ledger,
    ...(settings
      ? {
          settings: {
            coins_per_real: settings.coins_per_real,
            max_redeem_per_order: settings.max_redeem_per_order,
            expiration_days: settings.expiration_days,
          },
        }
      : {}),
  })
}

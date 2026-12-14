import { checkManualPaymentAllowed, MANUAL_PAYMENT_PROVIDER } from "../manual-payment"

describe("checkManualPaymentAllowed (pagamento manual nunca na Store API)", () => {
  const PIX = ["pp_mercadopago-br_pix_br"]
  const MANUAL = [MANUAL_PAYMENT_PROVIDER]

  it("provedor manual é recusado, com mensagem amigável", () => {
    const r = checkManualPaymentAllowed({ providerIds: MANUAL })
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/Pix ou cartão/i)
  })
  it("recusado mesmo que o carrinho (ou a env) aponte para o canal PDV: canal é editável pelo cliente", () => {
    process.env.PDV_SALES_CHANNEL_ID = "sc_pdv"
    expect(checkManualPaymentAllowed({ providerIds: MANUAL, salesChannelId: "sc_pdv" } as any).ok).toBe(false)
    delete process.env.PDV_SALES_CHANNEL_ID
  })
  it("manual misturado com outro provedor também é recusado", () => {
    expect(checkManualPaymentAllowed({ providerIds: [...PIX, ...MANUAL] }).ok).toBe(false)
  })
  it("sem sessão manual (Pix, cartão, total<=0 sem sessão) segue igual", () => {
    expect(checkManualPaymentAllowed({ providerIds: PIX }).ok).toBe(true)
    expect(checkManualPaymentAllowed({ providerIds: [] }).ok).toBe(true)
  })
})

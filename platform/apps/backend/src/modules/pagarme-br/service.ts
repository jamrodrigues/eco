import { AbstractPaymentProvider } from "@medusajs/framework/utils"
import {
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  UpdatePaymentInput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import crypto from "crypto"
import { toMinor, toMajorString } from "../../lib/money"

type PagarmeBrOptions = {
  apiKey?: string
  mode?: "sandbox" | "live"
  method: "pix" | "card" | "boleto"
  pixDiscountPercent?: number
}

/**
 * Pagar.me v5 payment provider for the Brasil region (@BackendMedusa, Fase 1).
 * Runs in sandbox/simulation mode when no real Pagar.me API key is set,
 * so local dev and the QA checklist never need external credentials.
 */
class PagarmeBrService extends AbstractPaymentProvider<PagarmeBrOptions> {
  static identifier = "pagarme-br"

  protected options_: PagarmeBrOptions

  constructor(container: any, options: PagarmeBrOptions) {
    super(container, options)
    this.options_ = options
  }

  protected isSandbox() {
    return !this.options_.apiKey || this.options_.mode !== "live"
  }

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    // input.amount vem em REAIS; o stub fake trabalha em centavos.
    const amount = toMinor(input.amount as any)
    const sessionId = `pagarme_${this.options_.method}_${crypto
      .randomUUID()
      .replace(/-/g, "")}`

    if (this.options_.method === "pix") {
      const expiresAt = new Date(Date.now() + 7200 * 1000).toISOString()
      const emv = this.buildFakePixEmv(sessionId, amount)
      return {
        id: sessionId,
        data: {
          id: sessionId,
          provider_method: "pix",
          qr_code_emv: emv,
          qr_code_base64: Buffer.from(emv).toString("base64"),
          expires_at: expiresAt,
          status: "pending",
          sandbox: this.isSandbox(),
        },
      }
    }

    if (this.options_.method === "card") {
      return {
        id: sessionId,
        data: {
          id: sessionId,
          provider_method: "card",
          max_installments: 12,
          installments_without_interest: 3,
          status: "pending",
          sandbox: this.isSandbox(),
        },
      }
    }

    // boleto
    const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
    return {
      id: sessionId,
      data: {
        id: sessionId,
        provider_method: "boleto",
        linha_digitavel: this.buildFakeBoletoLine(sessionId, amount),
        due_date: dueDate.toISOString(),
        status: "pending",
        sandbox: this.isSandbox(),
      },
    }
  }

  async authorizePayment(input: any): Promise<{ data: any; status: "authorized" }> {
    return { data: input.data, status: "authorized" }
  }

  async capturePayment(input: any) {
    return { data: { ...input.data, status: "captured" } }
  }

  async cancelPayment(input: any) {
    return { data: { ...input.data, status: "canceled" } }
  }

  async deletePayment(input: any) {
    return { data: { ...input.data } }
  }

  async refundPayment(input: any) {
    return { data: { ...input.data, status: "refunded" } }
  }

  async retrievePayment(input: any) {
    return { data: input.data }
  }

  async updatePayment(input: UpdatePaymentInput) {
    return { data: input.data }
  }

  async getPaymentStatus(input: any) {
    return { status: input.data?.status || "pending" }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const data = payload.data as any
    if (data?.event === "order.paid") {
      return {
        action: "captured",
        data: { session_id: data.session_id, amount: data.amount },
      }
    }
    return { action: "not_supported" }
  }

  private buildFakePixEmv(sessionId: string, amountCents: number) {
    const amount = toMajorString(amountCents)
    return `00020126580014br.gov.bcb.pix0136${sessionId}5204000053039865406${amount}5802BR5912LOJA ONLINE6009SAOPAULO62070503***6304${this.crc16Stub()}`
  }

  private buildFakeBoletoLine(sessionId: string, amountCents: number) {
    const hash = crypto
      .createHash("md5")
      .update(sessionId)
      .digest("hex")
      .slice(0, 11)
    return `34191.${hash.slice(0, 5)} ${hash.slice(5, 10)}.${hash.slice(
      10,
      11
    )}00000 00000.000000 1 ${String(amountCents).padStart(10, "0")}`
  }

  private crc16Stub() {
    return "ABCD"
  }
}

export default PagarmeBrService

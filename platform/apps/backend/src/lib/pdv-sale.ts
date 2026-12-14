import { toMinor, fromMinor } from "./money"

type SaleItem = { unit_price: number; quantity: number }

/**
 * Conta do balcão. Entrada e saída em REAIS (unidade do Medusa); a soma é
 * feita em centavos inteiros para não acumular erro de ponto flutuante.
 */
export function computePdvSale(input: {
  items: SaleItem[]
  payment_method: "pix" | "card" | "cash"
  cash_received?: number
}): { total: number; change: number; cashShort: boolean } {
  const totalMinor = input.items.reduce(
    (sum, i) => sum + toMinor(i.unit_price) * Number(i.quantity),
    0
  )
  const cashMinor = toMinor(input.cash_received ?? 0)
  const isCash = input.payment_method === "cash"
  return {
    total: fromMinor(totalMinor),
    change: isCash ? fromMinor(Math.max(0, cashMinor - totalMinor)) : 0,
    cashShort: isCash && cashMinor < totalMinor,
  }
}

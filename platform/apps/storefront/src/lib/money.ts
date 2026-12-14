/**
 * Dinheiro no storefront. Todo valor que vem do Medusa (preço, total,
 * frete, desconto) está em REAIS (113.94 = R$ 113,94). A conta é feita em
 * centavos inteiros (mesma regra do backend) para não acumular erro de
 * ponto flutuante; converta só nas pontas.
 */

export const PIX_DISCOUNT_PERCENT = 10

export function toMinor(reais: number): number {
  const n = Number(reais)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

export function fromMinor(cents: number): number {
  return Math.round(cents) / 100
}

/** Formata REAIS como moeda brasileira. */
export function formatBRL(reais: number): string {
  return Number(reais).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

/** Preço com desconto Pix, igual ao cálculo do servidor (arredonda o desconto em centavos). */
export function pixPriceOf(reais: number): number {
  const cents = toMinor(reais)
  return fromMinor(cents - Math.round((cents * PIX_DISCOUNT_PERCENT) / 100))
}

/** Valor de uma parcela (sem juros) em reais. */
export function installmentOf(reais: number, parts: number): number {
  return fromMinor(Math.round(toMinor(reais) / parts))
}

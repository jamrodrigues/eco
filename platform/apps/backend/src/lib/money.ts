/**
 * Dinheiro: o Medusa (e o admin) guardam valores em reais (unidade "major",
 * ex.: 113.94). Dentro da lógica de preço/desconto/moedas usamos centavos
 * inteiros para não acumular erro de ponto flutuante. Converta SÓ nas
 * fronteiras: ao ler do Medusa (toMinor) e ao gravar/enviar (fromMinor).
 */

type Numberish = number | string | { numeric?: number; toNumber?: () => number } | null | undefined

function toNumber(value: Numberish): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "object") {
    if (typeof value.numeric === "number") return value.numeric
    if (typeof value.toNumber === "function") return value.toNumber()
    return 0
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/** reais -> centavos inteiros. */
export function toMinor(major: Numberish): number {
  return Math.round(toNumber(major) * 100)
}

/** centavos -> reais. */
export function fromMinor(minor: number): number {
  return Math.round(minor) / 100
}

/** centavos -> "101.55" (formato que o Mercado Pago exige). */
export function toMajorString(minor: number): string {
  return fromMinor(minor).toFixed(2)
}

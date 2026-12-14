import test from "node:test"
import assert from "node:assert/strict"
import { toMinor, fromMinor, formatBRL, pixPriceOf, installmentOf } from "./money.ts"

const nb = (s: string) => s.replace(/ /g, " ")

test("formatBRL recebe reais (não divide por 100)", () => {
  assert.equal(nb(formatBRL(113.94)), "R$ 113,94")
  assert.equal(nb(formatBRL(0)), "R$ 0,00")
  assert.equal(nb(formatBRL(1234.5)), "R$ 1.234,50")
})

test("toMinor / fromMinor", () => {
  assert.equal(toMinor(113.94), 11394)
  assert.equal(toMinor(19.99 * 3), 5997)
  assert.equal(fromMinor(10155), 101.55)
  assert.equal(toMinor(Number.NaN), 0)
})

test("preço Pix: 10% como o servidor, com centavos", () => {
  // 113,94 - round(11,394) = 113,94 - 11,39 = 102,55
  assert.equal(pixPriceOf(113.94), 102.55)
  assert.equal(pixPriceOf(0), 0)
  assert.equal(pixPriceOf(89.9), 80.91)
})

test("parcela em 3x", () => {
  assert.equal(installmentOf(113.94, 3), 37.98)
  assert.equal(nb(formatBRL(installmentOf(349.9, 3))), "R$ 116,63")
})

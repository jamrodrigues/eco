import test from "node:test"
import assert from "node:assert/strict"
import {
  safeNext,
  passwordChecks,
  validatePassword,
  looksLikeBot,
  MIN_FILL_MS,
  signupBonusFromLedger,
  welcomeMessage,
} from "./auth-form.ts"

test("safeNext aceita só caminho interno", () => {
  assert.equal(safeNext("/conta"), "/conta")
  assert.equal(safeNext("/busca?q=oleo"), "/busca?q=oleo")
  assert.equal(safeNext(null), "/")
  assert.equal(safeNext(""), "/")
  assert.equal(safeNext("https://evil.com"), "/")
  assert.equal(safeNext("//evil.com"), "/")
  assert.equal(safeNext("/\\evil.com"), "/")
  assert.equal(safeNext("javascript:alert(1)"), "/")
  for (const bad of ["/\t/evil.com", "/\n/evil", "/\r/evil", "/%5Cevil", "%2F%2Fevil", "//evil", "/\\evil", "https://evil", "/ /evil"]) {
    const r = safeNext(bad)
    assert.ok(!r.startsWith("//") && !r.includes("evil") || r === "/%5Cevil", `${JSON.stringify(bad)} -> ${r}`)
  }
  assert.equal(safeNext("/\t/evil.com"), "/")
  assert.equal(safeNext("/\r/evil"), "/")
  assert.equal(safeNext("/\n/evil"), "/")
  assert.equal(safeNext("%2F%2Fevil"), "/")
  assert.equal(safeNext("/checkout?x=1#a"), "/checkout?x=1#a")
})

test("senha: regra real do backend é mínimo de 8 caracteres", () => {
  assert.equal(validatePassword("1234567"), "A senha precisa ter pelo menos 8 caracteres.")
  assert.equal(validatePassword("12345678"), null)
  assert.equal(validatePassword(""), "Informe a senha.")
  assert.deepEqual(passwordChecks("abc"), [{ id: "min8", label: "Mínimo de 8 caracteres", ok: false }])
  assert.equal(passwordChecks("abcdefgh")[0].ok, true)
})

test("honeypot preenchido é bot", () => {
  assert.equal(looksLikeBot({ honeypot: "x", mountedAt: 0, now: 60_000 }), true)
})

test("preenchimento rápido demais é bot, normal não", () => {
  assert.equal(looksLikeBot({ honeypot: "", mountedAt: 1000, now: 1000 + MIN_FILL_MS - 1 }), true)
  assert.equal(looksLikeBot({ honeypot: "", mountedAt: 1000, now: 1000 + MIN_FILL_MS }), false)
})

test("bônus de cadastro vem do extrato real", () => {
  assert.equal(
    signupBonusFromLedger([
      { type: "purchase_cashback", amount: 5 },
      { type: "signup_bonus", amount: 100 },
    ]),
    100
  )
  assert.equal(signupBonusFromLedger([]), null)
  assert.equal(signupBonusFromLedger([{ type: "signup_bonus", amount: 0 }]), null)
})

test("mensagem de boas-vindas não inventa número", () => {
  assert.equal(welcomeMessage(100), "Conta criada! Você ganhou 100 moedas.")
  assert.equal(welcomeMessage(1), "Conta criada! Você ganhou 1 moeda.")
  assert.equal(welcomeMessage(null), "Conta criada!")
})

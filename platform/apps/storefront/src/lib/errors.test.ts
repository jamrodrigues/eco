import test from "node:test"
import assert from "node:assert/strict"
import { friendlyError, GENERIC_ERROR } from "./errors.ts"

test("login inválido do Medusa vira pt-BR", () => {
  assert.match(friendlyError(new Error("Invalid email or password")), /E-mail ou senha incorretos/)
})

test("cupom inválido do Medusa vira pt-BR", () => {
  assert.match(
    friendlyError(new Error("The promotion code PROMO10 is invalid")),
    /cupom não é válido/
  )
})

test("estoque insuficiente vira pt-BR", () => {
  assert.match(
    friendlyError(new Error("Variant does not have the required inventory")),
    /estoque/
  )
})

test("falha de rede vira pt-BR", () => {
  assert.match(friendlyError(new TypeError("Failed to fetch")), /conexão/)
})

test("mensagem já em português passa direto", () => {
  assert.equal(friendlyError(new Error("Senha atual incorreta.")), "Senha atual incorreta.")
})

test("mensagem desconhecida em inglês cai no fallback genérico", () => {
  assert.equal(friendlyError(new Error("Something exploded in module X")), GENERIC_ERROR)
})

test("fallback customizado e valor não-Error", () => {
  assert.equal(friendlyError(undefined, "Não foi possível entrar."), "Não foi possível entrar.")
  assert.equal(friendlyError({ message: "Unauthorized" }), "Sua sessão expirou. Entre novamente para continuar.")
})

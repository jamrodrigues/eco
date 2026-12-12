import { buildLanguageCookie, needsDefaultLanguage, readCookie } from "../default-language"

describe("readCookie", () => {
  it("le o valor pelo nome", () => {
    expect(readCookie("a=1; lng=ptBR; b=2", "lng")).toBe("ptBR")
  })
  it("devolve null quando nao existe ou esta vazio", () => {
    expect(readCookie("a=1; xlng=en", "lng")).toBeNull()
    expect(readCookie("lng=", "lng")).toBeNull()
    expect(readCookie("", "lng")).toBeNull()
  })
})

describe("needsDefaultLanguage", () => {
  it("sem cookie e sem localStorage: sim", () => {
    expect(needsDefaultLanguage({ cookie: "a=1", stored: null })).toBe(true)
    expect(needsDefaultLanguage({ cookie: "", stored: "" })).toBe(true)
  })
  it("cookie en: nao (respeita a escolha)", () => {
    expect(needsDefaultLanguage({ cookie: "lng=en", stored: null })).toBe(false)
  })
  it("cookie ptBR: nao", () => {
    expect(needsDefaultLanguage({ cookie: "lng=ptBR", stored: null })).toBe(false)
  })
  it("so localStorage preenchido: nao", () => {
    expect(needsDefaultLanguage({ cookie: "", stored: "en" })).toBe(false)
  })
})

describe("buildLanguageCookie", () => {
  it("monta o cookie por 1 ano, com Secure so em https", () => {
    expect(buildLanguageCookie(false)).toBe("lng=ptBR; Path=/; Max-Age=31536000; SameSite=Lax")
    expect(buildLanguageCookie(true)).toBe("lng=ptBR; Path=/; Max-Age=31536000; SameSite=Lax; Secure")
  })
})

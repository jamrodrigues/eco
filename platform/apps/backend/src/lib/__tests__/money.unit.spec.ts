import { toMinor, fromMinor, toMajorString } from "../money"

describe("money", () => {
  it("toMinor converte reais em centavos inteiros", () => {
    expect(toMinor(113.94)).toBe(11394)
    expect(toMinor(0)).toBe(0)
    expect(toMinor(14.9)).toBe(1490)
  })
  it("toMinor não sofre com ponto flutuante", () => {
    expect(toMinor(1.005 * 3)).toBe(Math.round(1.005 * 3 * 100))
    expect(toMinor(0.1 + 0.2)).toBe(30)
    expect(toMinor(19.99 * 3)).toBe(5997)
  })
  it("toMinor aceita string e BigNumber-like e vira 0 se inválido", () => {
    expect(toMinor("101.55")).toBe(10155)
    expect(toMinor({ numeric: 10.5 } as any)).toBe(1050)
    expect(toMinor(undefined)).toBe(0)
    expect(toMinor(NaN)).toBe(0)
  })
  it("fromMinor converte centavos em reais", () => {
    expect(fromMinor(11394)).toBe(113.94)
    expect(fromMinor(10155)).toBe(101.55)
    expect(fromMinor(0)).toBe(0)
  })
  it("toMajorString formata com 2 casas", () => {
    expect(toMajorString(10155)).toBe("101.55")
    expect(toMajorString(5)).toBe("0.05")
    expect(toMajorString(1000)).toBe("10.00")
  })
})

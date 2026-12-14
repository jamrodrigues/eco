import { brl, orderConfirmationEmail } from "../templates"

const norm = (s: string) => s.replace(/ /g, " ")

describe("e-mail: valores em reais", () => {
  it("brl formata reais sem dividir por 100", () => {
    expect(norm(brl(113.94))).toBe("R$ 113,94")
  })
  it("pedido confirma total e itens em reais", () => {
    const e = orderConfirmationEmail({
      displayId: 5,
      total: 101.55,
      items: [{ title: "Kit", quantity: 1, unit_price: 113.94 }],
      isPix: true,
    } as any)
    const html = norm(e.html)
    expect(html).toContain("Total: R$ 101,55")
    expect(html).toContain("R$ 113,94")
  })
})

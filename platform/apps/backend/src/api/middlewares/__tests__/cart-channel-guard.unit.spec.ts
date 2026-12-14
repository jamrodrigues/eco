import { cartChannelGuard } from "../cart-channel-guard"

function run(body: any, currentChannel: string | null) {
  const cartService = { retrieveCart: jest.fn().mockResolvedValue({ id: "cart_1", sales_channel_id: currentChannel }) }
  const req: any = { params: { id: "cart_1" }, body, scope: { resolve: jest.fn().mockReturnValue(cartService) } }
  const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() }
  const next = jest.fn()
  return cartChannelGuard(req, res, next).then(() => ({ res, next, cartService }))
}

describe("cartChannelGuard (POST /store/carts/:id)", () => {
  it("recusa com 400 trocar o canal do carrinho", async () => {
    const { res, next } = await run({ sales_channel_id: "sc_pdv" }, "sc_web")
    expect(res.status).toHaveBeenCalledWith(400)
    expect(next).not.toHaveBeenCalled()
  })
  it("aceita reenviar o mesmo canal atual", async () => {
    const { next, res } = await run({ sales_channel_id: "sc_web" }, "sc_web")
    expect(next).toHaveBeenCalled()
    expect(res.status).not.toHaveBeenCalled()
  })
  it("sem sales_channel_id no corpo segue direto, sem consultar o carrinho", async () => {
    const { next, cartService } = await run({ email: "a@b.com" }, "sc_web")
    expect(next).toHaveBeenCalled()
    expect(cartService.retrieveCart).not.toHaveBeenCalled()
  })
  it("corpo vazio ou ausente segue", async () => {
    expect((await run(undefined, "sc_web")).next).toHaveBeenCalled()
  })
  it("carrinho sem canal + canal no corpo: recusa (fail-closed)", async () => {
    expect((await run({ sales_channel_id: "sc_pdv" }, null)).res.status).toHaveBeenCalledWith(400)
  })
})

import { POST } from "../route"
import { pixStatusEmitter } from "../../../../../pix-status/[order_id]/emitter"

function mockRes() {
  const res: any = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}
function mockReq() {
  const cartService = {
    retrieveCart: jest.fn().mockResolvedValue({ id: "cart_1", metadata: {} }),
    updateCarts: jest.fn().mockResolvedValue({}),
  }
  return { req: { params: { cart_id: "cart_1" }, scope: { resolve: jest.fn().mockReturnValue(cartService) } } as any, cartService }
}

describe("POST /store/pix/simulate-pay/:cart_id", () => {
  const OLD = { ...process.env }
  afterEach(() => { process.env = { ...OLD }; pixStatusEmitter.removeAllListeners() })

  it("em produção responde 404 e não toca no carrinho nem emite evento", async () => {
    process.env.NODE_ENV = "production"
    delete process.env.ALLOW_PIX_SIMULATION
    const listener = jest.fn(); pixStatusEmitter.on("cart_1", listener)
    const { req, cartService } = mockReq(); const res = mockRes()
    await POST(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(cartService.updateCarts).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it("em produção com ALLOW_PIX_SIMULATION=true (demo) simula", async () => {
    process.env.NODE_ENV = "production"; process.env.ALLOW_PIX_SIMULATION = "true"
    const { req, cartService } = mockReq(); const res = mockRes()
    await POST(req, res)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(cartService.updateCarts).toHaveBeenCalled()
  })

  it("qualquer outro valor de ALLOW_PIX_SIMULATION continua bloqueado em produção", async () => {
    process.env.NODE_ENV = "production"; process.env.ALLOW_PIX_SIMULATION = "1"
    const res = mockRes(); await POST(mockReq().req, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it("NODE_ENV ausente ou desconhecido: bloqueado (fechado por padrão)", async () => {
    delete process.env.ALLOW_PIX_SIMULATION
    for (const env of [undefined, "staging"]) {
      if (env === undefined) delete (process.env as any).NODE_ENV
      else (process.env as any).NODE_ENV = env
      const res = mockRes(); await POST(mockReq().req, res)
      expect(res.status).toHaveBeenCalledWith(404)
    }
  })

  it("NODE_ENV=test libera", async () => {
    process.env.NODE_ENV = "test"; delete process.env.ALLOW_PIX_SIMULATION
    const res = mockRes(); await POST(mockReq().req, res)
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it("fora de produção (desenvolvimento) simula e emite o evento", async () => {
    process.env.NODE_ENV = "development"; delete process.env.ALLOW_PIX_SIMULATION
    const listener = jest.fn(); pixStatusEmitter.on("cart_1", listener)
    const { req } = mockReq(); const res = mockRes()
    await POST(req, res)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(listener).toHaveBeenCalledWith({ status: "paid", cart_id: "cart_1" })
  })
})

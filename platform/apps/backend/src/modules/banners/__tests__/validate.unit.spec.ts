import { parseBannerInput } from "../validate"

const base = { image_url: "/images/desktop.jpg", alt: "Banner" }

describe("parseBannerInput image_url_mobile", () => {
  it("aceita criar sem image_url_mobile (opcional)", () => {
    const r = parseBannerInput(base, "create")
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.image_url_mobile).toBeUndefined()
  })

  it("aceita caminho relativo e https", () => {
    for (const url of ["/images/m.jpg", "https://cdn.exemplo.com/m.jpg"]) {
      const r = parseBannerInput({ ...base, image_url_mobile: url }, "create")
      expect(r).toEqual({ ok: true, data: expect.objectContaining({ image_url_mobile: url }) })
    }
  })

  it("rejeita image_url_mobile com formato invalido", () => {
    for (const url of ["http://x.com/m.jpg", "m.jpg", "javascript:alert(1)"]) {
      const r = parseBannerInput({ ...base, image_url_mobile: url }, "create")
      expect(r.ok).toBe(false)
    }
  })

  it("rejeita image_url_mobile que nao e texto", () => {
    expect(parseBannerInput({ ...base, image_url_mobile: 5 }, "create").ok).toBe(false)
  })

  it("PUT com null ou string vazia limpa o campo", () => {
    for (const v of [null, "", "   "]) {
      const r = parseBannerInput({ image_url_mobile: v }, "update")
      expect(r).toEqual({ ok: true, data: { image_url_mobile: null } })
    }
  })

  it("PUT sem o campo nao toca em image_url_mobile", () => {
    const r = parseBannerInput({ alt: "Novo" }, "update")
    expect(r).toEqual({ ok: true, data: { alt: "Novo" } })
  })

  it("apara espacos", () => {
    const r = parseBannerInput({ image_url_mobile: "  /images/m.jpg " }, "update")
    expect(r).toEqual({ ok: true, data: { image_url_mobile: "/images/m.jpg" } })
  })
})

describe("parseBannerInput link", () => {
  it("rejeita esquemas e destinos inseguros", () => {
    for (const link of ["javascript:alert(1)", "data:text/html,x", "//externo.com", "http://x.com", "busca"]) {
      expect(parseBannerInput({ ...base, link }, "create").ok).toBe(false)
    }
  })

  it("aceita caminho interno e https", () => {
    for (const link of ["/busca?q=x", "https://loja.com/p"]) {
      expect(parseBannerInput({ ...base, link }, "create")).toEqual({
        ok: true,
        data: expect.objectContaining({ link }),
      })
    }
  })

  it("opcional: null e vazio limpam no PUT", () => {
    for (const v of [null, "", "  "]) {
      expect(parseBannerInput({ link: v }, "update")).toEqual({ ok: true, data: { link: null } })
    }
  })
})

describe("parseBannerInput protocol-relative", () => {
  it("rejeita //cdn em image_url e image_url_mobile", () => {
    expect(parseBannerInput({ ...base, image_url: "//cdn.com/a.jpg" }, "create").ok).toBe(false)
    expect(parseBannerInput({ ...base, image_url_mobile: "//cdn.com/a.jpg" }, "create").ok).toBe(false)
  })
})

describe("parseBannerInput destinos disfarcados", () => {
  const bad = ["/\\evil.com", "/\\\\evil.com", "/\t/x", "/\n/x", "https://ok.com\\@evil"]
  const good = ["/busca?q=x", "/images/a.jpg", "https://cdn.x/a.jpg"]

  for (const field of ["link", "image_url", "image_url_mobile"]) {
    it(`${field} rejeita barra invertida e controle`, () => {
      for (const v of bad) {
        expect(parseBannerInput({ ...base, [field]: v }, "create").ok).toBe(false)
      }
    })
    it(`${field} aceita destinos validos`, () => {
      for (const v of good) {
        expect(parseBannerInput({ ...base, [field]: v }, "create").ok).toBe(true)
      }
    })
  }
})

describe("parseBannerInput http://localhost (so fora de producao)", () => {
  const original = process.env.NODE_ENV
  afterEach(() => {
    process.env.NODE_ENV = original
  })
  const local = "http://localhost:9000/static/123-banner.webp"

  it("aceita fora de producao em image_url, image_url_mobile e link", () => {
    process.env.NODE_ENV = "development"
    for (const field of ["image_url", "image_url_mobile", "link"]) {
      expect(parseBannerInput({ ...base, [field]: local }, "create").ok).toBe(true)
    }
  })

  it("rejeita em producao", () => {
    process.env.NODE_ENV = "production"
    for (const field of ["image_url", "image_url_mobile", "link"]) {
      expect(parseBannerInput({ ...base, [field]: local }, "create").ok).toBe(false)
    }
  })

  it("nunca aceita hosts que apenas comecam com localhost", () => {
    process.env.NODE_ENV = "development"
    for (const v of ["http://localhost.evil.com/a.jpg", "http://localhost@evil.com/a.jpg", "http://evil.com/a.jpg"]) {
      expect(parseBannerInput({ ...base, image_url: v }, "create").ok).toBe(false)
    }
  })
})

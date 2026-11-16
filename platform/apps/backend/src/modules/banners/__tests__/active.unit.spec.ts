import { filterActiveBanners } from "../active"

const NOW = new Date("2026-11-15T12:00:00.000Z")
const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3600 * 1000)

function banner(overrides: Record<string, unknown> = {}): any {
  return {
    id: `banner_${Math.random().toString(36).slice(2, 8)}`,
    image_url: "/images/banner.jpg",
    alt: "Banner",
    title: null,
    link: null,
    sort_order: 0,
    active: true,
    starts_at: null,
    ends_at: null,
    created_at: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }
}

describe("filterActiveBanners", () => {
  it("deixa de fora banners com active false", () => {
    const off = banner({ id: "off", active: false })
    const on = banner({ id: "on" })
    expect(filterActiveBanners([off, on], NOW).map((b) => b.id)).toEqual(["on"])
  })

  it("deixa de fora banners cujo starts_at esta no futuro", () => {
    const future = banner({ id: "future", starts_at: hoursFromNow(2) })
    const started = banner({ id: "started", starts_at: hoursFromNow(-2) })
    expect(filterActiveBanners([future, started], NOW).map((b) => b.id)).toEqual(["started"])
  })

  it("deixa de fora banners cujo ends_at ja passou", () => {
    const expired = banner({ id: "expired", ends_at: hoursFromNow(-1) })
    const running = banner({ id: "running", ends_at: hoursFromNow(1) })
    expect(filterActiveBanners([expired, running], NOW).map((b) => b.id)).toEqual(["running"])
  })

  it("aceita starts_at e ends_at nulos ou undefined como sempre valido", () => {
    const always = banner({ id: "always", starts_at: null, ends_at: null })
    const noDates = banner({ id: "nodates" })
    delete noDates.starts_at
    delete noDates.ends_at
    expect(filterActiveBanners([always, noDates], NOW).map((b) => b.id)).toEqual([
      "always",
      "nodates",
    ])
  })

  it("ordena por sort_order ascendente e desempata por created_at", () => {
    const b3 = banner({ id: "b3", sort_order: 3 })
    const b1late = banner({
      id: "b1late",
      sort_order: 1,
      created_at: new Date("2026-06-01T00:00:00.000Z"),
    })
    const b1early = banner({
      id: "b1early",
      sort_order: 1,
      created_at: new Date("2026-02-01T00:00:00.000Z"),
    })
    const b0 = banner({ id: "b0", sort_order: 0 })
    expect(filterActiveBanners([b3, b1late, b0, b1early], NOW).map((b) => b.id)).toEqual([
      "b0",
      "b1early",
      "b1late",
      "b3",
    ])
  })
})

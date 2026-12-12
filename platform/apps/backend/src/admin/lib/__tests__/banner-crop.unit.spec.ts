import {
  DESKTOP_TARGET,
  MOBILE_TARGET,
  MAX_IMAGE_BYTES,
  clampCrop,
  isLowResolution,
  validateImageFile,
} from "../banner-crop"

describe("alvos de recorte", () => {
  it("tem os tamanhos finais e proporcoes combinados", () => {
    expect(DESKTOP_TARGET).toEqual({ width: 1592, height: 470 })
    expect(MOBILE_TARGET).toEqual({ width: 750, height: 360 })
  })
})

describe("validateImageFile", () => {
  it("aceita jpg, png e webp ate o limite", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(validateImageFile({ type, size: 1000 })).toEqual({ ok: true })
    }
    expect(validateImageFile({ type: "image/png", size: MAX_IMAGE_BYTES })).toEqual({ ok: true })
  })

  it("recusa outros tipos", () => {
    for (const type of ["image/gif", "image/svg+xml", "application/pdf", ""]) {
      expect(validateImageFile({ type, size: 1000 }).ok).toBe(false)
    }
  })

  it("recusa arquivo acima de 10 MB e vazio", () => {
    expect(validateImageFile({ type: "image/png", size: MAX_IMAGE_BYTES + 1 }).ok).toBe(false)
    expect(validateImageFile({ type: "image/png", size: 0 }).ok).toBe(false)
  })
})

describe("isLowResolution", () => {
  it("avisa quando a area recortada e menor que o tamanho final", () => {
    expect(isLowResolution({ x: 0, y: 0, width: 1000, height: 295 }, DESKTOP_TARGET)).toBe(true)
    expect(isLowResolution({ x: 0, y: 0, width: 1592, height: 469 }, DESKTOP_TARGET)).toBe(true)
  })

  it("nao avisa quando a area cobre o tamanho final", () => {
    expect(isLowResolution({ x: 0, y: 0, width: 1592, height: 470 }, DESKTOP_TARGET)).toBe(false)
    expect(isLowResolution({ x: 0, y: 0, width: 3000, height: 900 }, MOBILE_TARGET)).toBe(false)
  })

  it("tolera valor fracionario que arredonda para o alvo", () => {
    expect(isLowResolution({ x: 0, y: 0, width: 1591.7, height: 470 }, DESKTOP_TARGET)).toBe(false)
  })
})

describe("clampCrop", () => {
  it("arredonda e mantem o retangulo dentro da imagem", () => {
    expect(clampCrop({ x: 10.4, y: 5.6, width: 100.2, height: 50.7 }, 1000, 500)).toEqual({
      x: 10,
      y: 6,
      width: 100,
      height: 51,
    })
  })

  it("corta o que passa da borda", () => {
    expect(clampCrop({ x: 950, y: 480, width: 100, height: 100 }, 1000, 500)).toEqual({
      x: 950,
      y: 480,
      width: 50,
      height: 20,
    })
  })

  it("nao deixa coordenada negativa e garante ao menos 1px", () => {
    expect(clampCrop({ x: -5, y: -2, width: 0, height: 0 }, 1000, 500)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    })
  })
})

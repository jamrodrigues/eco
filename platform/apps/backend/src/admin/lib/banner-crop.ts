/**
 * Logica pura do recorte de banner (sem canvas, sem rede). O componente
 * BannerImageUploader usa isto; o canvas e o upload ficam fora daqui.
 */
export type Size = { width: number; height: number }
export type PixelCrop = { x: number; y: number; width: number; height: number }

export const DESKTOP_TARGET: Size = { width: 1592, height: 470 }
export const MOBILE_TARGET: Size = { width: 750, height: 360 }

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

export function aspectOf(target: Size): number {
  return target.width / target.height
}

export function validateImageFile(
  file: { type: string; size: number }
): { ok: true } | { ok: false; message: string } {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, message: "Formato não aceito. Use JPG, PNG ou WebP." }
  }
  if (file.size <= 0) return { ok: false, message: "Arquivo vazio." }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: "Arquivo acima de 10 MB." }
  }
  return { ok: true }
}

/** Area recortada (px da imagem original) menor que o tamanho final = perda de nitidez. */
export function isLowResolution(crop: PixelCrop, target: Size): boolean {
  // O cropper devolve valores fracionarios: compara ja arredondado.
  return Math.round(crop.width) < target.width || Math.round(crop.height) < target.height
}

/** Arredonda e mantem o retangulo dentro da imagem (minimo 1x1). */
export function clampCrop(crop: PixelCrop, imageWidth: number, imageHeight: number): PixelCrop {
  const x = Math.min(Math.max(Math.round(crop.x), 0), Math.max(imageWidth - 1, 0))
  const y = Math.min(Math.max(Math.round(crop.y), 0), Math.max(imageHeight - 1, 0))
  const width = Math.max(1, Math.min(Math.round(crop.width), imageWidth - x))
  const height = Math.max(1, Math.min(Math.round(crop.height), imageHeight - y))
  return { x, y, width, height }
}

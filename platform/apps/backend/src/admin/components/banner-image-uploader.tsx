import { useCallback, useEffect, useRef, useState } from "react"
import Cropper from "react-easy-crop"
import {
  ACCEPTED_IMAGE_TYPES,
  DESKTOP_TARGET,
  MOBILE_TARGET,
  aspectOf,
  clampCrop,
  isLowResolution,
  validateImageFile,
  type PixelCrop,
  type Size,
} from "../lib/banner-crop"

type Props = {
  /** Chamado so quando os DOIS uploads deram certo. */
  onDone: (urls: { desktop: string; mobile: string }) => void
  disabled?: boolean
}

type CropState = { crop: { x: number; y: number }; zoom: number; pixels: PixelCrop | null }
const INITIAL: CropState = { crop: { x: 0, y: 0 }, zoom: 1, pixels: null }

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Não foi possível ler a imagem."))
    img.src = src
  })
}

async function renderCrop(img: HTMLImageElement, pixels: PixelCrop, target: Size): Promise<Blob> {
  const area = clampCrop(pixels, img.naturalWidth, img.naturalHeight)
  const canvas = document.createElement("canvas")
  canvas.width = target.width
  canvas.height = target.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Seu navegador não suporta canvas.")
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, target.width, target.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível gerar a imagem WebP."))),
      "image/webp",
      0.85
    )
  })
}

async function uploadBlob(blob: Blob, name: string): Promise<string> {
  const body = new FormData()
  body.append("files", new File([blob], name, { type: "image/webp" }))
  // Sem Content-Type: o navegador monta o boundary do multipart.
  const response = await fetch("/admin/uploads", { method: "POST", credentials: "include", body })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || `Falha no envio (${response.status}).`)
  }
  const data = await response.json()
  const url: string | undefined = data?.files?.[0]?.url
  if (!url) throw new Error("O servidor não devolveu a URL da imagem.")
  return url
}

export default function BannerImageUploader({ onDone, disabled }: Props) {
  const [src, setSrc] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [desktop, setDesktop] = useState<CropState>(INITIAL)
  const [mobile, setMobile] = useState<CropState>(INITIAL)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (src) URL.revokeObjectURL(src)
    }
  }, [src])

  function pick(file: File | undefined) {
    if (!file) return
    const check = validateImageFile(file)
    if (!check.ok) {
      setError(check.message)
      return
    }
    setError(null)
    setDesktop(INITIAL)
    setMobile(INITIAL)
    setSrc(URL.createObjectURL(file))
  }

  const onDesktopComplete = useCallback(
    (_: unknown, pixels: PixelCrop) => setDesktop((s) => ({ ...s, pixels })),
    []
  )
  const onMobileComplete = useCallback(
    (_: unknown, pixels: PixelCrop) => setMobile((s) => ({ ...s, pixels })),
    []
  )

  async function confirm() {
    if (!src || !desktop.pixels || !mobile.pixels) return
    setBusy(true)
    setError(null)
    try {
      const img = await loadImage(src)
      const [desktopBlob, mobileBlob] = await Promise.all([
        renderCrop(img, desktop.pixels, DESKTOP_TARGET),
        renderCrop(img, mobile.pixels, MOBILE_TARGET),
      ])
      const stamp = Date.now()
      const [desktopUrl, mobileUrl] = await Promise.all([
        uploadBlob(desktopBlob, `banner-${stamp}-desktop.webp`),
        uploadBlob(mobileBlob, `banner-${stamp}-mobile.webp`),
      ])
      // So aqui o formulario muda: falha em qualquer upload nao deixa nada pela metade.
      onDone({ desktop: desktopUrl, mobile: mobileUrl })
      setSrc(null)
    } catch (err: any) {
      setError(err.message || "Falha ao enviar as imagens.")
    } finally {
      setBusy(false)
    }
  }

  const box: React.CSSProperties = {
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    padding: 12,
    display: "grid",
    gap: 12,
  }

  function renderCropper(
    label: string,
    target: Size,
    state: CropState,
    setState: React.Dispatch<React.SetStateAction<CropState>>,
    onComplete: (a: unknown, p: PixelCrop) => void
  ) {
    const low = state.pixels ? isLowResolution(state.pixels, target) : false
    return (
      <div style={{ flex: "1 1 320px", minWidth: 0 }}>
        <strong style={{ fontSize: 13 }}>
          {label} ({target.width}×{target.height})
        </strong>
        <div style={{ position: "relative", height: 200, background: "#111", marginTop: 6 }}>
          <Cropper
            image={src as string}
            crop={state.crop}
            zoom={state.zoom}
            aspect={aspectOf(target)}
            onCropChange={(crop) => setState((s) => ({ ...s, crop }))}
            onZoomChange={(zoom) => setState((s) => ({ ...s, zoom }))}
            onCropComplete={onComplete}
          />
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, marginTop: 6 }}>
          Zoom
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={state.zoom}
            onChange={(e) => setState((s) => ({ ...s, zoom: Number(e.target.value) }))}
            style={{ flex: 1 }}
          />
        </label>
        {low && (
          <p style={{ color: "#92400e", fontSize: 12, marginTop: 4 }}>
            Imagem pequena, vai perder nitidez.
          </p>
        )}
      </div>
    )
  }

  return (
    <div style={box}>
      {!src ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            if (e.dataTransfer.files.length > 1) {
              setError("Envie uma imagem só.")
              return
            }
            pick(e.dataTransfer.files[0])
          }}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? "#ea580c" : "#d1d5db"}`,
            borderRadius: 8,
            padding: 24,
            textAlign: "center",
            cursor: "pointer",
            fontSize: 13,
            color: "#6b7280",
          }}
        >
          Arraste uma imagem aqui ou clique para escolher (JPG, PNG ou WebP, até 10 MB).
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(",")}
            disabled={disabled}
            style={{ display: "none" }}
            onChange={(e) => {
              pick(e.target.files?.[0])
              e.target.value = ""
            }}
          />
        </div>
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            {renderCropper("Desktop", DESKTOP_TARGET, desktop, setDesktop, onDesktopComplete)}
            {renderCropper("Celular", MOBILE_TARGET, mobile, setMobile, onMobileComplete)}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              disabled={busy || disabled || !desktop.pixels || !mobile.pixels}
              onClick={confirm}
              style={{
                background: "#ea580c",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                padding: "6px 12px",
                fontWeight: 600,
                cursor: busy ? "wait" : "pointer",
              }}
            >
              {busy ? "Enviando..." : "Usar estes recortes"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setSrc(null)}
              style={{
                background: "#6b7280",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                padding: "6px 12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Trocar imagem
            </button>
          </div>
        </>
      )}
      {error && <p style={{ color: "#dc2626", fontSize: 13 }}>{error}</p>}
    </div>
  )
}

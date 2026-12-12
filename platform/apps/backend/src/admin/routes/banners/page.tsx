import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useState } from "react"
import BannerImageUploader from "../../components/banner-image-uploader"

type Banner = {
  id: string
  image_url: string
  image_url_mobile: string | null
  alt: string
  title: string | null
  link: string | null
  sort_order: number
  active: boolean
  starts_at: string | null
  ends_at: string | null
}

type BannerForm = {
  image_url: string
  image_url_mobile: string
  alt: string
  title: string
  link: string
  sort_order: string
  active: boolean
  starts_at: string // datetime-local (hora local do navegador)
  ends_at: string
}

const EMPTY_FORM: BannerForm = {
  image_url: "",
  image_url_mobile: "",
  alt: "",
  title: "",
  link: "",
  sort_order: "0",
  active: true,
  starts_at: "",
  ends_at: "",
}

// O admin roda no dominio da API; caminhos "/images/..." pertencem ao storefront.
// Constante fixa (import.meta.env nao passa no tsc deste projeto, CommonJS).
const STOREFRONT_URL = "https://vruumoto.com.br"

function previewSrc(url: string): string {
  return url.startsWith("/") ? `${STOREFRONT_URL}${url}` : url
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || `${response.status}`)
  }
  return response.json()
}

// ISO (UTC) vindo da API -> valor de datetime-local (hora local)
function isoToLocalInput(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

// valor de datetime-local (hora local) -> ISO para a API; vazio = null
function localInputToIso(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function formatDateTime(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function windowLabel(banner: Banner): string {
  if (!banner.starts_at && !banner.ends_at) return "sempre"
  const from = banner.starts_at ? formatDateTime(banner.starts_at) : "início livre"
  const to = banner.ends_at ? formatDateTime(banner.ends_at) : "sem fim"
  return `${from} até ${to}`
}

function bannerToForm(banner: Banner): BannerForm {
  return {
    image_url: banner.image_url,
    image_url_mobile: banner.image_url_mobile ?? "",
    alt: banner.alt,
    title: banner.title ?? "",
    link: banner.link ?? "",
    sort_order: String(banner.sort_order),
    active: banner.active,
    starts_at: isoToLocalInput(banner.starts_at),
    ends_at: isoToLocalInput(banner.ends_at),
  }
}

const BannersPage = () => {
  const [banners, setBanners] = useState<Banner[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [permitted, setPermitted] = useState<boolean | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<BannerForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [showUploader, setShowUploader] = useState(false)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const { banners: list } = await adminFetch<{ banners: Banner[] }>("/admin/banners")
      setBanners(list)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    adminFetch<{ permissions: Record<string, unknown> }>("/admin/access-control/me")
      .then((me) => setPermitted(me.permissions.banners === true))
      .catch(() => setPermitted(true)) // modulo indisponivel: nao trava a tela
  }, [])

  useEffect(() => {
    load()
  }, [])

  function setField<K extends keyof BannerForm>(key: K, value: BannerForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function startEdit(banner: Banner) {
    setEditingId(banner.id)
    setForm(bannerToForm(banner))
    setError(null)
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowUploader(false)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body = {
      image_url: form.image_url.trim(),
      image_url_mobile: form.image_url_mobile.trim() || null,
      alt: form.alt.trim(),
      title: form.title.trim() || null,
      link: form.link.trim() || null,
      sort_order: Number(form.sort_order || 0),
      active: form.active,
      starts_at: localInputToIso(form.starts_at),
      ends_at: localInputToIso(form.ends_at),
    }
    try {
      if (editingId) {
        await adminFetch(`/admin/banners/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        })
      } else {
        await adminFetch("/admin/banners", { method: "POST", body: JSON.stringify(body) })
      }
      cancelEdit()
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(banner: Banner) {
    if (!window.confirm("Excluir este banner? Essa ação não pode ser desfeita.")) return
    setBusyId(banner.id)
    setError(null)
    try {
      await adminFetch(`/admin/banners/${banner.id}`, { method: "DELETE" })
      if (editingId === banner.id) cancelEdit()
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (permitted === false) {
    return (
      <div style={{ padding: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Banners</h1>
        <p style={{ color: "#dc2626" }}>Seu papel não tem permissão para acessar Banners.</p>
      </div>
    )
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "6px 8px",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    fontSize: 14,
  }
  const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, fontSize: 13, fontWeight: 600 }

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Banners</h1>
      <p style={{ color: "#6b7280", marginBottom: 16, fontSize: 13 }}>
        Os banners ativos e dentro da janela de datas aparecem no carrossel da loja, em ordem de
        "Ordem" (menor primeiro).
      </p>

      {error && <p style={{ color: "#dc2626", marginBottom: 12 }}>{error}</p>}

      {loading ? (
        <p>Carregando...</p>
      ) : banners.length === 0 ? (
        <p style={{ color: "#6b7280", marginBottom: 24 }}>Nenhum banner cadastrado.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ padding: 8 }}>Imagem</th>
              <th style={{ padding: 8 }}>Título</th>
              <th style={{ padding: 8 }}>Ordem</th>
              <th style={{ padding: 8 }}>Ativo</th>
              <th style={{ padding: 8 }}>Janela</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {banners.map((banner) => (
              <tr key={banner.id} style={{ borderBottom: "1px solid #f3f4f6", verticalAlign: "top" }}>
                <td style={{ padding: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <div>
                      <img
                        src={previewSrc(banner.image_url)}
                        alt={banner.alt}
                        width={160}
                        style={{ width: 160, height: "auto", borderRadius: 4, display: "block" }}
                      />
                      <span style={{ fontSize: 11, color: "#6b7280" }}>Desktop</span>
                    </div>
                    {banner.image_url_mobile && (
                      <div>
                        <img
                          src={previewSrc(banner.image_url_mobile)}
                          alt={`${banner.alt} (celular)`}
                          width={80}
                          style={{ width: 80, height: "auto", borderRadius: 4, display: "block" }}
                        />
                        <span style={{ fontSize: 11, color: "#6b7280" }}>Celular</span>
                      </div>
                    )}
                  </div>
                </td>
                <td style={{ padding: 8 }}>{banner.title || <span style={{ color: "#9ca3af" }}>—</span>}</td>
                <td style={{ padding: 8 }}>{banner.sort_order}</td>
                <td style={{ padding: 8 }}>{banner.active ? "Sim" : "Não"}</td>
                <td style={{ padding: 8, fontSize: 13 }}>{windowLabel(banner)}</td>
                <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      disabled={busyId === banner.id}
                      onClick={() => startEdit(banner)}
                      style={buttonStyle("#374151")}
                    >
                      Editar
                    </button>
                    <button
                      disabled={busyId === banner.id}
                      onClick={() => remove(banner)}
                      style={buttonStyle("#dc2626")}
                    >
                      Excluir
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form onSubmit={save} style={{ maxWidth: 720, display: "grid", gap: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>
          {editingId ? "Editar banner" : "Novo banner"}
        </h2>
        <p style={{ color: "#92400e", background: "#fef3c7", padding: "8px 10px", borderRadius: 6, fontSize: 13 }}>
          Desktop: 1592×470 px (proporção 3,4:1). Celular (opcional): 750×360 px (2:1); sem imagem de celular, a do desktop é cortada nas laterais — deixe o texto no centro. Use uma URL https:// ou um arquivo em /images/ do storefront.
        </p>

        <div style={{ display: "grid", gap: 6 }}>
          <button
            type="button"
            onClick={() => setShowUploader((v) => !v)}
            style={{ ...buttonStyle("#374151"), justifySelf: "start" }}
          >
            {showUploader ? "Fechar envio de imagem" : "Enviar imagem e recortar"}
          </button>
          {showUploader && (
            <BannerImageUploader
              disabled={saving}
              onDone={({ desktop, mobile }) => {
                setForm((current) => ({ ...current, image_url: desktop, image_url_mobile: mobile }))
                setShowUploader(false)
              }}
            />
          )}
        </div>

        {(form.image_url || form.image_url_mobile) && (
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            {form.image_url && (
              <div>
                <img src={previewSrc(form.image_url)} alt="Prévia desktop" style={{ width: 240, borderRadius: 4, display: "block" }} />
                <span style={{ fontSize: 11, color: "#6b7280" }}>Desktop</span>
              </div>
            )}
            {form.image_url_mobile && (
              <div>
                <img src={previewSrc(form.image_url_mobile)} alt="Prévia celular" style={{ width: 120, borderRadius: 4, display: "block" }} />
                <span style={{ fontSize: 11, color: "#6b7280" }}>Celular</span>
              </div>
            )}
          </div>
        )}

        <label style={labelStyle}>
          URL da imagem
          <input
            required
            value={form.image_url}
            onChange={(e) => setField("image_url", e.target.value)}
            placeholder="/images/banner-verao.jpg ou https://..."
            style={inputStyle}
          />
        </label>

        <label style={labelStyle}>
          URL da imagem para celular (opcional)
          <input
            value={form.image_url_mobile}
            onChange={(e) => setField("image_url_mobile", e.target.value)}
            placeholder="/images/banner-verao-mobile.jpg ou https://..."
            style={inputStyle}
          />
        </label>

        <label style={labelStyle}>
          Texto alternativo (alt)
          <input
            required
            value={form.alt}
            onChange={(e) => setField("alt", e.target.value)}
            style={inputStyle}
          />
        </label>

        <label style={labelStyle}>
          Título (opcional)
          <input value={form.title} onChange={(e) => setField("title", e.target.value)} style={inputStyle} />
        </label>

        <label style={labelStyle}>
          Link ao clicar (opcional)
          <input
            value={form.link}
            onChange={(e) => setField("link", e.target.value)}
            placeholder="/colecao/verao"
            style={inputStyle}
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={labelStyle}>
            Ordem
            <input
              type="number"
              step={1}
              value={form.sort_order}
              onChange={(e) => setField("sort_order", e.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={{ ...labelStyle, flexDirection: "row", alignItems: "center", gap: 8, marginTop: 22 }}>
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setField("active", e.target.checked)}
            />
            Ativo
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={labelStyle}>
            Começa em (vazio = já)
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => setField("starts_at", e.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            Termina em (vazio = nunca)
            <input
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => setField("ends_at", e.target.value)}
              style={inputStyle}
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" disabled={saving} style={buttonStyle("#ea580c")}>
            {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Criar banner"}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit} style={buttonStyle("#6b7280")}>
              Cancelar edição
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

function buttonStyle(bg: string): React.CSSProperties {
  return {
    background: bg,
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "6px 12px",
    fontWeight: 600,
    cursor: "pointer",
  }
}

export const config = defineRouteConfig({
  label: "Banners",
})

export default BannersPage

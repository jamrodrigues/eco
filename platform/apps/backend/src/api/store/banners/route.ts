import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BANNERS_MODULE } from "../../../modules/banners"
import type BannersModuleService from "../../../modules/banners/service"
import { filterActiveBanners } from "../../../modules/banners/active"

/**
 * GET /store/banners
 *
 * Publica. Banners que valem agora (ativos e dentro da janela starts_at/ends_at),
 * ordenados por sort_order. So os campos de exibicao saem na resposta.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const bannersService: BannersModuleService = req.scope.resolve(BANNERS_MODULE)
  const all = await bannersService.listBanners({}, {
    order: { sort_order: "ASC", created_at: "ASC" },
  })

  const banners = filterActiveBanners(all, new Date()).map((banner) => ({
    id: banner.id,
    image_url: banner.image_url,
    image_url_mobile: banner.image_url_mobile ?? null,
    alt: banner.alt,
    title: banner.title,
    link: banner.link,
  }))

  res.setHeader("Cache-Control", "public, max-age=60")
  res.json({ banners })
}

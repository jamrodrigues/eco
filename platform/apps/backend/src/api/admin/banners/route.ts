import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BANNERS_MODULE } from "../../../modules/banners"
import type BannersModuleService from "../../../modules/banners/service"
import { parseBannerInput } from "../../../modules/banners/validate"

/**
 * GET /admin/banners — todos os banners (ativos e inativos), por sort_order.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const bannersService: BannersModuleService = req.scope.resolve(BANNERS_MODULE)
  const banners = await bannersService.listBanners({}, {
    order: { sort_order: "ASC" },
  })
  res.status(200).json({ banners })
}

/**
 * POST /admin/banners — cria um banner. image_url e alt são obrigatórios.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = parseBannerInput(req.body, "create")
  if (!parsed.ok) {
    return res.status(400).json({ message: parsed.message })
  }

  const bannersService: BannersModuleService = req.scope.resolve(BANNERS_MODULE)
  // Mesmo padrao de api/admin/product-reviews: mutacao direta no service do modulo
  // (sem workflow). Warning da regra silenciado de proposito.
  // eslint-disable-next-line @medusajs/no-service-mutations-in-api-route
  const banner = await bannersService.createBanners({
    ...parsed.data,
    image_url: parsed.data.image_url as string,
    alt: parsed.data.alt as string,
  })

  res.status(201).json({ banner })
}

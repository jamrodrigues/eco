import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BANNERS_MODULE } from "../../../../modules/banners"
import type BannersModuleService from "../../../../modules/banners/service"
import { parseBannerInput } from "../../../../modules/banners/validate"

/**
 * PUT /admin/banners/:id — atualização parcial: só os campos enviados são gravados.
 */
export async function PUT(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params as { id: string }

  const parsed = parseBannerInput(req.body, "update")
  if (!parsed.ok) {
    return res.status(400).json({ message: parsed.message })
  }

  const bannersService: BannersModuleService = req.scope.resolve(BANNERS_MODULE)
  const [existing] = await bannersService.listBanners({ id })
  if (!existing) {
    return res.status(404).json({ message: "Banner não encontrado." })
  }

  // Mesmo padrao de api/admin/product-reviews/[id]: mutacao direta no service do modulo.
  // eslint-disable-next-line @medusajs/no-service-mutations-in-api-route
  const banner = await bannersService.updateBanners({ id, ...parsed.data })

  res.status(200).json({ banner })
}

/**
 * DELETE /admin/banners/:id — apaga o banner.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params as { id: string }

  const bannersService: BannersModuleService = req.scope.resolve(BANNERS_MODULE)
  const [existing] = await bannersService.listBanners({ id })
  if (!existing) {
    return res.status(404).json({ message: "Banner não encontrado." })
  }

  // Mesmo padrao acima: mutacao direta no service do modulo.
  // eslint-disable-next-line @medusajs/no-service-mutations-in-api-route
  await bannersService.deleteBanners(id)

  res.status(200).json({ id, deleted: true })
}

import { model } from "@medusajs/framework/utils"

/**
 * Banner do carrossel da home. image_url aceita URL https:// ou caminho
 * relativo em /images/ do storefront (sem upload nesta fase). A janela de
 * exibicao vem de starts_at/ends_at; null = sem limite nesse lado.
 */
const Banner = model.define("banner", {
  id: model.id().primaryKey(),
  image_url: model.text(),
  alt: model.text(),
  title: model.text().nullable(),
  link: model.text().nullable(),
  sort_order: model.number().default(0),
  active: model.boolean().default(true),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
})

export default Banner

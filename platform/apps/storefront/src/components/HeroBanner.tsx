import manifest from "../../public/assets/manifest.json"
import type { Banner } from "@/lib/medusa"
import HeroCarousel from "./HeroCarousel"
import SmartImage from "./SmartImage"

const heroMain = manifest.banners.hero_main_1

export default function HeroBanner({ slides = [] }: { slides?: Banner[] }) {
  if (slides.length > 0) {
    return (
      <section className="w-full max-w-container mx-auto px-0 md:px-4 mt-0 md:mt-3">
        <div className="flex gap-2.5">
          <HeroCarousel slides={slides} />
          <div className="hidden md:flex flex-col gap-2.5">
            <SideTiles />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="w-full max-w-container mx-auto px-0 md:px-4 mt-0 md:mt-3">
      {/* Uma imagem so (mobile full-bleed, desktop 796x235): evita baixar duas vezes. */}
      <div className="flex gap-2.5">
        <div className="relative w-full aspect-[375/180] md:w-[796px] md:h-[235px] md:aspect-auto md:rounded bg-gradient-to-br from-action to-brand flex items-center justify-center overflow-hidden">
          <SmartImage
            src={heroMain.src}
            alt={heroMain.alt}
            fill
            priority
            sizes="(max-width: 767px) 100vw, 796px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-black/40" />
          <span className="relative text-white font-bold text-lg md:text-2xl px-6 text-center [text-shadow:0_1px_3px_rgba(0,0,0,.6)]">
            Ofertas do dia em peças para moto
          </span>
        </div>
        <div className="hidden md:flex flex-col gap-2.5">
          <SideTiles />
        </div>
      </div>
    </section>
  )
}

function SideTiles() {
  return (
    <>
      <div className="w-[398px] h-[115px] rounded bg-success flex items-center justify-center text-white font-semibold">
        Retire grátis na loja
      </div>
      <div className="w-[398px] h-[115px] rounded bg-info flex items-center justify-center text-white font-semibold">
        Pix com 10% de desconto
      </div>
    </>
  )
}

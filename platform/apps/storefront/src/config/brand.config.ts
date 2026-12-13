export interface BrandConfig {
  storeName: string
  storeTagline: string
  officialBadgeLabel: string
  coinsLabel: string
  guaranteeTitle: string
  guaranteeDescription: string
  theme: {
    primaryHex: string
    headerGradientStart: string
    headerGradientEnd: string
    secondaryLightBg: string
  }
  features: {
    enableVehicleFitmentFilter: boolean
    enableOemPartNumberSearch: boolean
    enableHyperlocalCityBadge: boolean
    enablePwaInstallPrompt: boolean
    showOfficialBadge: boolean
  }
  /** Opcional — quando ausente, o Header mostra o storeName em texto. */
  logoImagePath?: string
  /** Opcional — cidade/UF de origem do envio, exibida na ficha técnica ("Envio de"). */
  shipsFromLabel?: string
  /**
   * Opcional — quando ausente, ServiceShortcuts usa a lista genérica.
   * `icon` e o nome do icone no catalogo Material Symbols
   * (fonts.google.com/icons), renderizado via <MaterialIcon>.
   */
  serviceShortcuts?: { icon: string; label: string; href: string }[]
  /**
   * Dados legais/institucionais — opcionais. Quando ausentes (ex: branch
   * `main`, white-label genérico) o Footer não renderiza o bloco legal.
   */
  legalName?: string
  cnpj?: string
  address?: string
  supportEmail?: string
  /** Local de retirada na loja (frete grátis), campos estruturados do endereço. */
  pickupAddress?: {
    address_1: string
    neighborhood: string
    city: string
    province: string
    postal_code: string
  }
  developedByLabel?: string
  developedByUrl?: string
}

export const brandConfig: BrandConfig = {
  storeName: process.env.NEXT_PUBLIC_STORE_NAME || "Vruumoto",
  storeTagline: "Peça certa. Rápido. Entrega expressa pro motoboy e pro moto cliente.",
  officialBadgeLabel: "ORIGINAL",
  coinsLabel: "Moedas Vruum",
  guaranteeTitle: "Garantia Vruumoto",
  guaranteeDescription:
    "Peça 100% compatível com a sua moto ou devolução gratuita em até 7 dias.",
  theme: {
    primaryHex: "#FF5A1F",
    headerGradientStart: "#E8440A",
    headerGradientEnd: "#FF7A33",
    secondaryLightBg: "rgba(255, 90, 31, 0.08)",
  },
  features: {
    enableVehicleFitmentFilter: true,
    enableOemPartNumberSearch: true,
    enableHyperlocalCityBadge: true,
    enablePwaInstallPrompt: true,
    showOfficialBadge: false,
  },
  logoImagePath: "/icons/vruumoto-wordmark-white.png",
  shipsFromLabel: "Satuba - AL",
  serviceShortcuts: [
    { icon: "link", label: "Kit Relação", href: "/busca?q=kit%20rela%C3%A7%C3%A3o" },
    { icon: "tire_repair", label: "Pneus & Câmaras", href: "/busca?categoria=pneus-%26-c%C3%A2maras" },
    { icon: "sports_motorsports", label: "Capacetes & Jaquetas", href: "/busca?categoria=capacetes-%26-jaquetas" },
    { icon: "oil_barrel", label: "Óleos & Filtros", href: "/busca?categoria=%C3%B3leos-%26-filtros" },
    { icon: "album", label: "Freios", href: "/busca?q=freio" },
    { icon: "two_wheeler", label: "Entrega Expressa Motoboy", href: "/institucional/entrega" },
  ],
  legalName: "Vrumm Motos",
  cnpj: "69.233.612/0001-20",
  address: "Avenida em Projeto, 08, Recanto da Poesia, Satuba - AL, CEP 57120-000",
  supportEmail: "contato@vruumoto.com.br",
  pickupAddress: {
    address_1: "Avenida em Projeto, 08",
    neighborhood: "Recanto da Poesia",
    city: "Satuba",
    province: "AL",
    postal_code: "57120000",
  },
  developedByLabel: "Desenvolvido por astrealabs.com.br",
  developedByUrl: "https://astrealabs.com.br",
}

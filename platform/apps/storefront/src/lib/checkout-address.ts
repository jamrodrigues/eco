/**
 * Endereço/validação do checkout (lógica pura, testável). Os campos
 * começam vazios: nunca pré-preencher com dado fictício, o comprador
 * poderia enviar o pedido para um endereço que não é o dele.
 */

export type CheckoutAddress = {
  first_name: string
  last_name: string
  phone: string
  address_1: string
  neighborhood: string
  city: string
  province: string
  postal_code: string
  country_code: string
  cpf: string
}

export const EMPTY_CHECKOUT_ADDRESS: CheckoutAddress = {
  first_name: "",
  last_name: "",
  phone: "",
  address_1: "",
  neighborhood: "",
  city: "",
  province: "",
  postal_code: "",
  country_code: "br",
  cpf: "",
}

type SavedAddressLike = {
  is_default_shipping: boolean
  first_name: string | null
  last_name: string | null
  phone: string | null
  address_1: string | null
  address_2: string | null
  city: string | null
  province: string | null
  postal_code: string | null
  country_code: string | null
  metadata?: Record<string, unknown> | null
}

/** Endereço salvo do cliente (padrão de entrega, ou o primeiro) → campos do checkout. */
export function addressFromSaved(saved: SavedAddressLike[]): Partial<CheckoutAddress> | null {
  const pick = saved.find((a) => a.is_default_shipping) ?? saved[0]
  if (!pick) return null
  return {
    first_name: pick.first_name ?? "",
    last_name: pick.last_name ?? "",
    phone: pick.phone ?? "",
    address_1: pick.address_1 ?? "",
    // O painel (/conta) guarda o bairro em metadata.neighborhood.
    neighborhood:
      typeof pick.metadata?.neighborhood === "string" ? pick.metadata.neighborhood : "",
    city: pick.city ?? "",
    province: normalizeUf(pick.province ?? ""),
    postal_code: pick.postal_code ?? "",
    country_code: (pick.country_code ?? "br").toLowerCase(),
  }
}

const digits = (v: string) => v.replace(/\D/g, "")

const STATES: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE",
  "distrito federal": "DF", "espirito santo": "ES", goias: "GO", maranhao: "MA",
  "mato grosso": "MT", "mato grosso do sul": "MS", "minas gerais": "MG", para: "PA",
  paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ",
  "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR",
  "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
}

/** "São Paulo" / "sao paulo" / "sp" -> "SP". Valor desconhecido volta como veio. */
export function normalizeUf(v: string): string {
  const raw = v.trim()
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase()
  const key = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  return STATES[key] ?? raw
}

export function isValidCep(v: string): boolean {
  return digits(v).length === 8
}

export function isValidCpf(v: string): boolean {
  const d = digits(v)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const calc = (len: number) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i)
    const r = (sum * 10) % 11
    return r === 10 ? 0 : r
  }
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10])
}

export function validateCheckoutForm(input: {
  address: CheckoutAddress
  email: string
  method: string
  /** Retirada na loja: endereço de entrega não se aplica. */
  pickup?: boolean
}): Record<string, string> {
  const { address: a, email, method, pickup } = input
  const errors: Record<string, string> = {}
  if (!a.first_name.trim()) errors.first_name = "Informe o nome."
  if (!a.last_name.trim()) errors.last_name = "Informe o sobrenome."
  if (digits(a.phone).length < 10) errors.phone = "Informe o telefone com DDD."
  if (!pickup) {
    if (!isValidCep(a.postal_code)) errors.postal_code = "Informe um CEP válido com 8 dígitos."
    if (!a.address_1.trim()) errors.address_1 = "Informe o endereço com número."
    if (method === "boleto" && !a.neighborhood.trim()) errors.neighborhood = "Informe o bairro (obrigatório para boleto)."
    if (!a.city.trim()) errors.city = "Informe a cidade."
    if (!/^[A-Za-z]{2}$/.test(normalizeUf(a.province))) errors.province = "Informe a UF com 2 letras."
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Informe um e-mail válido."
  if (!isValidCpf(a.cpf)) errors.cpf = "Informe um CPF válido."
  return errors
}

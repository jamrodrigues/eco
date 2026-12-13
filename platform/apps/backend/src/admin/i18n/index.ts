import ptBR from "./json/ptBR.json"

// O Medusa faz deepMerge destes recursos sobre as traduções padrão do
// dashboard: só as chaves abaixo são sobrescritas, o resto do pt-BR fica.
export default {
  ptBR: {
    translation: ptBR,
  },
}

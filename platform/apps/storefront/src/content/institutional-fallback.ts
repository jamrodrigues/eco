import { brandConfig } from "../config/brand.config.ts"

/**
 * Páginas institucionais de reserva. O storefront tenta primeiro o backend
 * (`/store/institutional-pages/:slug`, editável no Admin). Se a página não
 * existe lá (ex.: o seed nunca rodou no ambiente) ou o backend está fora,
 * usa este conteúdo, para que Política de Privacidade, Termos, Cookies etc.
 * nunca deem 404.
 *
 * `body` é uma lista de parágrafos; um parágrafo começando com "## " é
 * renderizado como subtítulo.
 *
 * Os textos legais são uma versão PROVISÓRIA, genérica para loja online no
 * Brasil, sem revisão jurídica. Dados da empresa vêm de `brandConfig`;
 * o que não existe no repositório fica como marcador visível "[A DEFINIR]".
 */

export type InstitutionalPage = { title: string; body: string[] }

export const PROVISIONAL_NOTICE =
  "Versão provisória — em revisão jurídica. Este texto é um modelo base e pode mudar. Em caso de dúvida, fale com a gente pelos canais abaixo."

const name = brandConfig.storeName
const company = brandConfig.legalName
  ? `${brandConfig.legalName}${brandConfig.cnpj ? `, CNPJ ${brandConfig.cnpj}` : ""}`
  : "[RAZÃO SOCIAL E CNPJ A DEFINIR]"
const address = brandConfig.address ?? "[ENDEREÇO A DEFINIR]"
const email = brandConfig.supportEmail ?? "[E-MAIL DE CONTATO A DEFINIR]"
const phone = "[TELEFONE/WHATSAPP A DEFINIR]"

const contactLines = [
  "## Contato",
  `E-mail: ${email}`,
  `Telefone/WhatsApp: ${phone}`,
  `Endereço: ${address}`,
]

export const INSTITUTIONAL_FALLBACK: Record<string, InstitutionalPage> = {
  privacidade: {
    title: "Política de Privacidade",
    body: [
      PROVISIONAL_NOTICE,
      `Esta Política explica como a ${name} trata dados pessoais de quem visita o site, cria uma conta ou compra, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, “LGPD”) e demais normas aplicáveis.`,
      "## 1. Quem é o controlador",
      `O controlador dos dados é ${company}, com sede em ${address}. Contato: ${email}.`,
      "Encarregado pelo tratamento de dados (DPO), canal previsto no art. 41 da LGPD: [A DEFINIR].",
      "## 2. Dados que coletamos",
      "Fornecidos por você: nome, sobrenome, e-mail, telefone, senha (armazenada de forma protegida, nunca em texto aberto), CPF, endereço de entrega, data de nascimento e sexo (opcionais, se você preencher no perfil), avaliações de produtos e mensagens enviadas ao suporte.",
      "Gerados pela compra: itens do pedido, valores, forma de pagamento escolhida, status do pagamento e da entrega, saldo e extrato de moedas.",
      "Coletados automaticamente: endereço IP, data e hora de acesso, tipo de navegador e dispositivo, páginas visitadas e preferências de cookies (veja a Política de Cookies).",
      "Dados de cartão de crédito são digitados em campos seguros do processador de pagamento e não passam pelos nossos servidores nem ficam armazenados por nós.",
      "## 3. Para que usamos e em qual base legal (art. 7º da LGPD)",
      "Execução de contrato e procedimentos preliminares: criar e manter sua conta, processar o pedido, cobrar, entregar ou disponibilizar para retirada, emitir comprovantes e atender trocas, devoluções e garantia.",
      "Cumprimento de obrigação legal ou regulatória: emissão de documentos fiscais, guarda de registros exigida em lei e atendimento a ordens de autoridades.",
      "Legítimo interesse: segurança da loja, prevenção a fraudes e abusos, melhoria do site e comunicações estritamente ligadas ao seu pedido.",
      "Consentimento: envio de ofertas e novidades (marketing) e cookies não essenciais, quando você autorizar. Você pode retirar o consentimento a qualquer momento, sem prejuízo do que foi feito antes.",
      "Exercício regular de direitos: defesa em processos judiciais, administrativos ou arbitrais.",
      "## 4. Com quem compartilhamos",
      "Somente o necessário para a finalidade: processadores de pagamento (Mercado Pago ou outro homologado, que tratam os dados de pagamento conforme suas próprias políticas), transportadoras e Correios (nome, endereço e telefone para entrega), provedores de hospedagem, infraestrutura e envio de e-mail, e autoridades quando houver obrigação legal. Não vendemos nem alugamos seus dados.",
      "## 5. Transferência internacional",
      "Alguns provedores de tecnologia podem armazenar ou processar dados fora do Brasil. Nesse caso, a transferência só ocorre nas hipóteses e com as garantias previstas no art. 33 da LGPD.",
      "## 6. Cookies",
      "Usamos cookies essenciais (login, carrinho, segurança) e, com seu consentimento, cookies de análise de uso. Detalhes e como recusar na Política de Cookies.",
      "## 7. Por quanto tempo guardamos",
      "Dados de cadastro: enquanto a conta estiver ativa e pelo tempo necessário para cumprir as finalidades acima. Dados de pedidos, pagamentos e notas fiscais: pelos prazos exigidos pela legislação fiscal, tributária e contábil (em regra, 5 anos) e pelos prazos de prescrição para defesa de direitos. Registros de acesso ao site: pelo prazo legal do Marco Civil da Internet (Lei nº 12.965/2014), de 6 meses. Passados esses prazos, os dados são eliminados ou anonimizados, conforme o art. 16 da LGPD.",
      "## 8. Segurança",
      "Adotamos medidas técnicas e administrativas para proteger os dados contra acesso não autorizado, perda e alteração, como conexão criptografada (HTTPS), controle de acesso e senhas protegidas. Nenhum sistema é totalmente invulnerável; em caso de incidente que possa gerar risco relevante, comunicaremos você e a Autoridade Nacional de Proteção de Dados (ANPD) nos termos da lei.",
      "## 9. Seus direitos (art. 18 da LGPD)",
      "Você pode, a qualquer momento: confirmar se tratamos seus dados; acessá-los; corrigir dados incompletos, inexatos ou desatualizados; pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade; pedir portabilidade; pedir eliminação dos dados tratados com base em consentimento; saber com quem compartilhamos; ser informado sobre a possibilidade de não consentir e suas consequências; e revogar o consentimento.",
      "Parte dos dados (nome, telefone, endereços) você mesmo edita na área “Minha Conta”. Para os demais pedidos, escreva para o contato abaixo informando seu nome e e-mail de cadastro; responderemos em prazo razoável e podemos pedir informações para confirmar que você é o titular. Você também pode reclamar à ANPD.",
      "## 10. Crianças e adolescentes",
      "A loja não é direcionada a menores de 18 anos. Compras por menores devem ser feitas com a participação de um responsável.",
      "## 11. Alterações desta Política",
      "Podemos atualizar esta Política. A versão vigente é sempre a publicada nesta página, com a data da última atualização: [DATA A DEFINIR].",
      ...contactLines,
      "Encarregado (DPO): [A DEFINIR]",
    ],
  },
  termos: {
    title: "Termos de Uso e Condições de Venda",
    body: [
      PROVISIONAL_NOTICE,
      "Estes Termos regem o uso do site e as compras feitas nele, em conformidade com o Código de Defesa do Consumidor (Lei nº 8.078/1990, “CDC”), o Decreto nº 7.962/2013 (comércio eletrônico) e o Marco Civil da Internet (Lei nº 12.965/2014). Ao criar uma conta ou comprar, você declara que leu e concorda com eles.",
      "## 1. Quem somos",
      `Razão social: ${brandConfig.legalName ?? "[RAZÃO SOCIAL A DEFINIR]"}. CNPJ: ${brandConfig.cnpj ?? "[CNPJ A DEFINIR]"}. Endereço: ${address}. E-mail: ${email}. Telefone/WhatsApp: ${phone}.`,
      "## 2. Cadastro e conta",
      "Para comprar é necessário criar uma conta com dados verdadeiros, completos e atualizados (inclusive CPF e endereço). Você é responsável por manter a senha em sigilo e por tudo que ocorrer na sua conta. É preciso ter 18 anos ou ser assistido por responsável. Podemos suspender contas com indícios de fraude ou uso indevido.",
      "## 3. Produtos, ofertas e compatibilidade",
      "Descrições, imagens e informações de compatibilidade com modelos de moto são apresentadas com o máximo de cuidado, mas confira sempre se a peça serve na sua moto (modelo, ano, versão) antes de comprar; em caso de dúvida, fale conosco. A oferta apresentada nos vincula, nos termos do CDC. Imagens são ilustrativas.",
      "## 4. Preços e disponibilidade",
      "Os preços estão em reais e podem mudar sem aviso prévio, valendo o exibido no momento em que você finaliza o pedido. O frete é informado antes da finalização. Se houver erro evidente de preço ou falta de estoque após o pedido, entraremos em contato para cancelar ou ajustar, com reembolso integral de qualquer valor já pago.",
      "## 5. Formas de pagamento",
      "Aceitamos Pix (com 10% de desconto sobre o valor dos produtos), cartão de crédito (em até 3x sem juros) e boleto bancário, conforme disponibilidade no checkout. O pedido é confirmado após a aprovação do pagamento; boletos e Pix não pagos no prazo cancelam o pedido. Pagamentos são processados por instituições de pagamento parceiras (como o Mercado Pago), sujeitas a análise antifraude.",
      "## 6. Entrega e retirada",
      "Prazos e valores variam conforme o CEP e a modalidade escolhida e são informados antes da compra, contados a partir da confirmação do pagamento. Também é possível retirar o pedido na loja, sem custo de frete, no endereço indicado no checkout. Veja a página Entrega. Confira o pacote no recebimento e informe imediatamente qualquer avaria.",
      "## 7. Direito de arrependimento",
      "Em compras feitas fora do estabelecimento (internet), você pode desistir em até 7 dias corridos do recebimento do produto, sem precisar justificar (art. 49 do CDC; art. 5º do Decreto nº 7.962/2013), com devolução integral dos valores pagos, inclusive o frete. Regras na página Trocas e Devoluções.",
      "## 8. Garantia e vícios",
      "Além da garantia legal prevista no CDC (art. 26), o produto pode ter garantia do fabricante, quando informada. Vícios de qualidade ou quantidade são tratados conforme o art. 18 do CDC. Veja a página Trocas e Devoluções.",
      "## 9. Moedas (programa de fidelidade)",
      "As moedas são um benefício promocional exclusivo de clientes com conta e login. Não têm valor em dinheiro, não podem ser sacadas, vendidas, transferidas ou trocadas por dinheiro e só servem como desconto em compras na loja, dentro do limite por pedido e da validade definidos pela loja e informados no carrinho e na conta. Fraude, abuso ou cancelamento de compra podem levar ao estorno ou cancelamento das moedas. O programa pode ser alterado ou encerrado, respeitadas as moedas já creditadas nas condições vigentes.",
      "## 10. Propriedade intelectual",
      `Marcas, logotipos, textos e imagens do site pertencem à ${name} ou a seus parceiros e não podem ser copiados ou usados sem autorização.`,
      "## 11. Uso do site e responsabilidade",
      "É proibido usar o site para fraude, ataque, coleta automatizada de dados ou qualquer ato ilícito. Empregamos esforços razoáveis para manter o site disponível e seguro, mas ele pode ficar indisponível por manutenção ou fatos fora de nosso controle. Nossa responsabilidade segue o CDC; não respondemos por danos causados por informações falsas fornecidas por você, uso indevido da sua conta por terceiros por falta de sigilo da senha ou instalação inadequada de peças por pessoa sem habilitação técnica.",
      "## 12. Dados pessoais",
      "O tratamento de dados segue a Política de Privacidade.",
      "## 13. Alterações",
      "Podemos atualizar estes Termos; vale a versão publicada nesta página na data da compra.",
      "## 14. Lei aplicável e foro",
      "Aplica-se a lei brasileira. Fica eleito o foro do domicílio do consumidor para dirimir conflitos, conforme o CDC.",
      ...contactLines,
    ],
  },
  cookies: {
    title: "Política de Cookies",
    body: [
      PROVISIONAL_NOTICE,
      "Cookies são pequenos arquivos que o navegador guarda no seu dispositivo para o site funcionar, lembrar suas escolhas e entender como é usado. Esta Política complementa a Política de Privacidade.",
      "## Cookies essenciais (sempre ativos)",
      "Necessários para a loja funcionar: manter você logado (sessão), guardar o carrinho, proteger contra fraudes e registrar sua escolha sobre cookies. Sem eles, login, carrinho e checkout não funcionam, por isso não podem ser desativados.",
      "## Cookies de análise (somente com seu consentimento)",
      "Ajudam a entender quais páginas são mais usadas e onde há problemas, para melhorar a loja. Só são ativados se você aceitar.",
      "## Como escolher",
      "No aviso exibido no primeiro acesso você pode: Aceitar todos, Aceitar só os essenciais, ou Personalizar. Sua escolha fica salva no navegador.",
      "## Como recusar ou mudar de ideia",
      "Escolha “Só essenciais” no aviso. Para mudar depois, apague os dados do site (cookies e armazenamento local) nas configurações do navegador e o aviso será exibido de novo. Você também pode bloquear cookies pelo navegador, mas partes da loja podem deixar de funcionar.",
      ...contactLines,
    ],
  },
  "devolucoes-reembolsos": {
    title: "Trocas, Devoluções e Garantia",
    body: [
      PROVISIONAL_NOTICE,
      "Estas regras seguem o Código de Defesa do Consumidor (Lei nº 8.078/1990).",
      "## 1. Arrependimento: 7 dias corridos",
      "Comprou pela internet e mudou de ideia? Você pode desistir em até 7 dias corridos, contados do recebimento do produto, sem precisar explicar o motivo (art. 49 do CDC). Devolvemos todos os valores pagos, inclusive o frete da ida. O produto deve voltar sem uso, completo e, se possível, na embalagem original.",
      "## 2. Produto com defeito (vício)",
      "Se a peça apresentar vício de qualidade que a torne inadequada ao uso ou diminua seu valor, ou vier diferente do anunciado, o fornecedor tem até 30 dias para sanar o problema (art. 18 do CDC). Se não for resolvido nesse prazo, você escolhe entre: troca por produto da mesma espécie, restituição do valor pago ou abatimento proporcional do preço.",
      "## 3. Garantia legal",
      "Para reclamar de vícios aparentes ou de fácil constatação, o prazo legal é de 90 dias para produto durável (como a maioria das peças e acessórios de moto) e de 30 dias para não durável, contados do recebimento (art. 26 do CDC). Para vícios ocultos, o prazo começa a contar quando o defeito aparece. Quando o fabricante oferece garantia adicional, ela é somada à garantia legal.",
      "## 4. Instalação e uso",
      "Peças instaladas de forma inadequada, mau uso, desgaste normal ou modificação podem não ser cobertas. Em caso de dúvida na instalação, procure um mecânico habilitado.",
      "## 5. Como solicitar",
      "1) Entre em contato pelos canais abaixo informando número do pedido, e-mail da compra e o motivo (arrependimento, defeito ou produto errado), com fotos quando houver defeito ou avaria. 2) Receba as instruções de envio da devolução ou da avaliação do produto. 3) Envie o produto conforme combinado. 4) Após o recebimento e a conferência, fazemos a troca ou o reembolso.",
      "## 6. Reembolso",
      "O reembolso é feito pela mesma forma de pagamento da compra: Pix volta por Pix ou transferência; cartão é estornado na fatura (pode levar até duas faturas, conforme a operadora); boleto é devolvido por transferência bancária.",
      "## 7. Retirada na loja",
      "Pedidos retirados na loja seguem as mesmas regras; a devolução pode ser feita no próprio endereço de retirada, combinando antes pelos canais de contato.",
      ...contactLines,
    ],
  },
  entrega: {
    title: "Entrega e Retirada",
    body: [
      PROVISIONAL_NOTICE,
      `Enviamos de ${brandConfig.shipsFromLabel ?? "nosso estoque"}. O valor e o prazo exatos são calculados pelo seu CEP na página do produto e no checkout, antes de você pagar.`,
      "## Modalidades",
      "Padrão (transportadora ou Correios): de 3 a 7 dias úteis, com frete calculado por CEP.",
      "Expresso Local (motoboy): no mesmo dia ou no dia seguinte, disponível apenas em cidades atendidas, verificado pelo CEP.",
      `Retirada na loja: sem custo de frete (é o único caso em que o frete é zero). Local: ${address}. Horário de retirada: [A DEFINIR].`,
      "## Prazos",
      "O prazo começa a contar após a confirmação do pagamento e a separação do pedido. Pedidos pagos por boleto só são liberados após a compensação.",
      "## Recebimento",
      "Confira a embalagem ao receber. Havendo avaria ou diferença, recuse a entrega ou avise pelos canais de contato com fotos. Em caso de ausência, a transportadora pode tentar nova entrega conforme suas regras.",
      "## Arrependimento e devolução",
      "Veja a página Trocas, Devoluções e Garantia.",
      ...contactLines,
    ],
  },
  pagamento: {
    title: "Formas de Pagamento",
    body: [
      PROVISIONAL_NOTICE,
      "## Pix",
      "Pagamento por QR Code ou código copia e cola, com 10% de desconto sobre o valor dos produtos. O pedido é liberado assim que o Pix é confirmado.",
      "## Cartão de crédito",
      "Em até 3x sem juros. Os dados do cartão são digitados em campos seguros do processador de pagamento e não passam pelos nossos servidores. Sujeito a análise antifraude.",
      "## Boleto bancário",
      "O pedido é liberado após a compensação, conforme o prazo informado pelo meio de pagamento. Boleto não pago no prazo cancela o pedido.",
      "## Moedas",
      "Clientes com conta podem usar moedas como desconto, dentro do limite por pedido informado no carrinho. Moedas não têm valor em dinheiro. Regras nos Termos de Uso.",
      "## Processamento",
      "Os pagamentos são processados por instituições de pagamento parceiras (como o Mercado Pago).",
      ...contactLines,
    ],
  },
  "fale-conosco": {
    title: "Fale Conosco",
    body: [
      PROVISIONAL_NOTICE,
      "Dúvidas sobre peças, compatibilidade com a sua moto, pedidos, entrega ou trocas: fale com a gente.",
      ...contactLines,
      "Informe o número do pedido e, para dúvidas de compatibilidade, o modelo e o ano da moto.",
    ],
  },
  "central-de-ajuda": {
    title: "Central de Ajuda",
    body: [
      "Respostas rápidas sobre as dúvidas mais comuns:",
      "## Como acompanho meu pedido?",
      "Entre na sua conta e abra “Minhas Compras”.",
      "## Como sei se a peça serve na minha moto?",
      "Use o filtro de moto na loja e confira a compatibilidade na página do produto. Se ainda tiver dúvida, fale com a gente antes de comprar.",
      "## Quais são os prazos e formas de pagamento?",
      "Veja as páginas Entrega e Formas de Pagamento.",
      "## Quero trocar ou devolver",
      "Veja a página Trocas, Devoluções e Garantia.",
      ...contactLines,
    ],
  },
  "como-comprar": {
    title: "Como Comprar",
    body: [
      "Escolha o produto, selecione a variação quando houver e adicione ao carrinho. Entre na sua conta (ou crie uma, é rápido), informe o endereço de entrega e finalize com Pix, cartão ou boleto.",
      "Depois da compra, acompanhe o pedido em “Minhas Compras”, na sua conta.",
    ],
  },
  "sobre-nos": {
    title: `Sobre a ${name}`,
    body: [
      brandConfig.storeTagline,
      `A ${name} vende peças e acessórios para motos, com entrega para as regiões atendidas, informadas no cálculo de frete, e entrega expressa por motoboy em cidades atendidas.`,
      `${company}. ${address}.`,
    ],
  },
  politicas: {
    title: "Políticas",
    body: [
      "Nossas políticas estão em páginas separadas:",
      "Política de Privacidade, Termos de Uso, Política de Cookies, Trocas, Devoluções e Garantia, Entrega e Formas de Pagamento. Você encontra todas no rodapé do site.",
    ],
  },
}

// Apelidos: a mesma página servida por mais de um endereço.
const ALIASES: Record<string, string> = {
  "politica-de-privacidade": "privacidade",
  "termos-de-uso": "termos",
  "politica-de-cookies": "cookies",
  trocas: "devolucoes-reembolsos",
}

export function getFallbackInstitutionalPage(slug: string): InstitutionalPage | null {
  return INSTITUTIONAL_FALLBACK[ALIASES[slug] ?? slug] ?? null
}

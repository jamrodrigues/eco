# Auditoria de UX/UI da loja Vruumoto — 2026-12-12

Escopo: `https://vruumoto.com.br` (storefront) e tela de login de `https://api.vruumoto.com.br/app/login` (admin Medusa 2.21). Ambiente demo. Nenhum pedido finalizado, nenhum pagamento, nenhuma alteração de código.
Método: Playwright em 390×844 (celular) e 1440×900 (desktop); Lighthouse (acessibilidade, boas práticas, SEO, celular) e trace de performance via Chrome DevTools MCP; contraste calculado por script (WCAG 2.2 e APCA).
Screenshots: `/tmp/claude-1000/s/257786854331/scratchpad/ux-eco/` (nomes citados abaixo; relatórios Lighthouse em `lh-home/`, `lh-pdp/`, `lh-login/`; scripts em `contrast.py` e `oklch.py`).

Conta de teste criada (apagar depois): `teste.designer+eco@example.com` / senha `(senha fora do repositório)` (cliente "Teste Designer"; ganhou 100 moedas de bônus de cadastro). Também foi enviado 1 pedido de "esqueci a senha" para esse e-mail (antes de a conta existir) e há 1 carrinho com 1 item (Kit Relação) associado a ela. Nenhum outro dado criado.

---

## 1. Resumo executivo — os 10 problemas mais graves (impacto × frequência)

| # | Problema | Quem afeta | Onde |
|---|---|---|---|
| 1 | **Checkout: frete e Pix inconsistentes.** A linha "Frete" mostra R$ 14,90 riscado e R$ 0,00 verde, mas o Resumo soma R$ 14,90 (total R$ 128,84). O "Desconto Pix Exclusivo" está em R$ 0,00 com Pix selecionado, embora a PDP prometa "R$ 102,55 com Pix". O cupom da loja (`CUPOMLOJA5`) devolve 400 "invalid" e o carrinho mostra "Ativo" mesmo assim. Prometer um preço e cobrar outro mata a confiança. | Todo comprador | `/cart`, `/checkout` (33, 41, 32) |
| 2 | **Checkout vem pré-preenchido com endereço falso** (Av. Paulista 1000, São Paulo/SP, CEP 01310-100, tel. 11999999999) para quem não tem endereço salvo. O comprador pode enviar o pedido para um endereço que não é o dele sem perceber, e o frete é calculado para esse CEP. | Todo comprador novo | `/checkout` (33, 41). Origem: `app/checkout/page.tsx:181-186` |
| 3 | **Todas as páginas institucionais dão 404** (17 de 17 testadas: ajuda, entrega, pagamento, políticas, cookies, privacidade, termos, fale conosco, sobre, carreiras, blog etc.). O rodapé inteiro, o banner de cookies e o checkbox obrigatório "Li e aceito a Política de Privacidade" do cadastro levam a 404. Risco LGPD (consentimento sem texto acessível) e de confiança. | Todos | `/institucional/*` (21, 34) |
| 4 | **Slider "Arraste para verificar" inacessível e frágil.** Não entra na ordem de Tab (o Tab pula do "Entrar com senha" para o botão sem passar por ele), não tem papel/aria, não funciona por teclado nem leitor de tela. Quem não usa mouse/toque não consegue entrar nem se cadastrar. É só estado do cliente (não valida nada no servidor, não protege de bot). O arrasto some se o ponteiro sai da trilha de 36 px (`onMouseLeave`), a peça verde escapa 1 px da trilha, não há `touch-action`. Tem de ser refeito toda vez que se abre a tela. | Teclado, leitor de tela, idosos, PCD; qualquer um em tela de toque | `/login` (02, 03, 05) |
| 5 | **Login/cadastro sem labels, sem `autocomplete`, fonte de 14 px.** Todos os campos de login, cadastro, endereço, checkout, trocar senha só têm placeholder (some ao digitar; no "Trocar senha" ninguém sabe qual campo é qual). Sem `autocomplete`/`inputmode` (CEP e telefone no teclado de letras, gerenciador de senha não ajuda). 14 px faz o iOS dar zoom ao focar o campo. | Todos no celular | `/login`, `/conta`, `/checkout` (04, 05, 13, 17) |
| 6 | **Erro de login em inglês cru** ("Invalid email or password"), 12 px, sem `role="alert"`, sem foco, sem dica ("esqueceu a senha?"). | Quem erra a senha | `/login` (03) |
| 7 | **Contraste do botão primário e dos links de marca reprova AA.** Branco sobre `#FF5A1F` = 3,12:1 (precisa 4,5). Afeta "Entrar", "Criar Conta", "Adicionar", "Comprar", "Fazer Pedido", abas ativas, links, banner de cookies. Também `#00BFA5` (frete grátis) 2,33:1, verde Pix 3,30:1, placeholder 2,54:1. Lighthouse acessibilidade: home 87, PDP 86, login 95. | Todos, pior ao sol no celular | todas |
| 8 | **Painel da conta no celular: sem "Sair"**, abas cortadas ("Minha…", "Moedas" fora da tela, barra de rolagem visível), aba padrão "Minhas Compras" é a 4ª, e não há aviso de que existem mais abas. Endereço sem número/bairro/complemento separados e **sem autopreenchimento por CEP**. "Saldo: ... moedas" fica travado em "..." no carrinho. | Cliente logado | `/conta`, `/cart` (11, 12, 13, 32) |
| 9 | **Admin: login genérico do Medusa** ("Bem-vindo ao Medusa", ícone Medusa, favicon vazio `data:,`, título da aba "Bem-vindo ao Medusa - Medusa", campo e-mail sem label). Sem identidade para o dono da loja. Viável sem fork (seção 2). | Dono da loja | `/app/login` (01, 44) |
| 10 | **Peso e performance de imagem.** Logo PNG de 561 KB (2172×724 exibido em ~180 px) em todas as páginas, hero JPG de 878 KB, foto de produto de 818 KB (1024² exibida a 166 px), sem WebP/AVIF/srcset. LCP da home 3,56 s (Fast 4G + CPU 4×). Header: ícones só com nome da ligadura (`shopping_cart`, `help`) como nome acessível, alvos de 24×25 px. Catálogo com "Sem foto" em 3 de 4 produtos. | Celular em 4G | home, todas |

Outros pontos relevantes (fora do top 10): checkout mostra "Carregando..." em texto puro por 4 a 7 s; busca sem filtros/ordenação/contagem; título da aba é "Vruumoto" em todas as páginas e não há `<h1>` na home; sheet "Adicionar" exige um "Confirmar" extra mesmo com variação pré-selecionada; "Retirar na Loja grátis, Loja Física Matriz" aparece com origem em Satuba-AL; nenhum `prefers-reduced-motion` no CSS; ver seção por tela.

---

## 2. Login do admin — `https://api.vruumoto.com.br/app/login` (screenshots 01, 44)

### Estado atual
Cartão central de 280 px, fundo `bg-ui-bg-subtle`, ícone Medusa (caixa preta com hexágono), título "Bem-vindo ao Medusa", subtítulo "Faça login para acessar a área da conta", campos "Email" e "Senha" com placeholder, botão preto "Continuar com Email", "Esqueceu a senha? - Redefinir". O tema acompanha o sistema do usuário (claro no meu teste, escuro com `prefers-color-scheme: dark`, fundo `rgb(24,24,27)`). Campo e-mail sem label associado (senha tem). Altura dos campos/botão 32 px (padrão Medusa UI; aceitável em desktop, pequeno no celular). Favicon vazio (`data:,`), `<title>` "Bem-vindo ao Medusa - Medusa". Mistura de idioma: botão "Continuar com Email" e placeholder "Email" (sem acento/hífen) ao lado de textos corretos em pt-BR.

### O que dá para customizar no Medusa 2.21 sem fork (verificado em `node_modules/@medusajs/dashboard` e `admin-bundler`)
| Recurso | Evidência | Viável? |
|---|---|---|
| Zonas de widget `login.before` e `login.after` | `login-SVXTNKWX.mjs:706-711`: renderizadas dentro da coluna de 280 px, antes e depois do formulário de e-mail/senha | Sim. Dá para pôr wordmark da Vruumoto, slogan, aviso ("Acesso restrito à equipe"), link de ajuda. O wordmark entra **abaixo** do título e do ícone Medusa. |
| Sobrescrever textos (`login.title`, `login.hint`, `auth.login.*`) | `populateI18n` faz `deepMerge` dos recursos do projeto sobre os padrões (`app.js:253472`). Chave do idioma é `ptBR` (o mesmo `DEFAULT_LANGUAGE` do projeto). Hoje `src/admin/i18n/index.ts` exporta `{}` | Sim: criar `src/admin/i18n/json/ptBR.json` com `{"login":{"title":"Painel Vruumoto","hint":"Entre para gerenciar a loja"}, ...}` e exportar `ptBR: { translation: ptBR }`. Também troca "Continuar com Email". Convite usa `invite.title` ("Bem-vindo ao Medusa") e precisa do mesmo override. |
| Substituir o ícone/AvatarBox | `AvatarBox` é componente interno fixo, sem slot | Não via API. **Gambiarra viável:** CSS injetado por `admin.vite` (ver abaixo) escondendo o AvatarBox por seletor e usando o wordmark num widget `login.before`. Frágil a upgrade do Medusa. Troca de verdade = fork. |
| `admin.vite` (config) | `types/dist/common/config-module.d.ts:108` expõe `vite?: (config) => InlineConfig`, e o bundler roda `transformIndexHtml` | Sim: plugin Vite que injeta no `index.html` `<link rel="icon">` próprio (hoje vazio), `<title>`, `<meta theme-color>` e um `<style>` com variáveis do tema. Limitação: o título dinâmico é recalculado pelo React; checar se o sufixo "- Medusa" volta. |
| Tema/cores | O dashboard usa variáveis CSS do `@medusajs/ui` (`--bg-interactive`, `--button-inverted` etc.) | Sim: sobrescrever variáveis no `<style>` injetado, por exemplo botão primário na cor da marca. Cuidado com contraste (usar o laranja escurecido, ver seção 9). |
| Logo do menu lateral, layout do login (split screen), remover "Redefinir" | Componentes internos | Fork. |

### Proposta ideal (viável sem fork)
1. Override de tradução: título "Painel Vruumoto", subtítulo "Entre para gerenciar produtos, banners e pedidos", botão "Entrar", placeholders "E-mail" e "Senha" (e `invite.title`).
2. Widget `login.before` com o wordmark branco sobre uma faixa/gradiente da marca (`#E8440A → #FF7A33`, o mesmo do header da loja) e a linha "Acesso restrito à equipe da loja". O wordmark deve usar uma versão SVG/PNG pequena (≤ 20 KB), não o PNG de 561 KB do storefront.
3. Plugin `admin.vite`: favicon da Vruumoto, `<title>` "Painel Vruumoto", `theme-color`, e variáveis CSS para botão primário em laranja escurecido (`#C2410C`, branco 5,18:1) e foco visível laranja.
4. Esconder o ícone Medusa por CSS (aceitando a fragilidade) ou aceitá-lo menor sob o wordmark.
5. Dar label ao campo e-mail (aria-label) pelo mesmo widget não é possível (campo interno); fica como limitação.
Modo escuro: manter o do Medusa (superfícies `#18181B`), apenas trocar o acento.

### Versão mínima
Só o override de tradução (`ptBR.json`) + favicon por `admin.vite`. Troca "Bem-vindo ao Medusa" por texto da loja, remove o favicon vazio e o `- Medusa` do título; custo de poucas linhas, sem tocar em componente.

---

## 3. Login e cadastro do cliente — `/login`

Screenshots: 02 (desktop), 03 (erro), 04 e 05 (celular), 06 a 08 (esqueci senha), 09 e 10 (cadastro e retorno).

### Estado atual
Desktop: metade esquerda gradiente laranja com "Vruumoto" e slogan; metade direita com cartão de 384 px, abas, campos, slider, botão e link. Celular: a metade laranja some (`hidden md:flex`), **sobra só o cartão flutuando no meio da tela cinza**, sem logo, sem header, sem "voltar para a loja", com o banner de cookies cobrindo ~25% da tela (04). Nenhum rodapé/ajuda.

### Problemas
| # | Problema | Evidência | Proposta ideal | Mínima |
|---|---|---|---|---|
| L1 | Slider inacessível (ver item 4 do resumo) | `SliderCaptcha.tsx` (só `onMouse*`/`onTouchMove`, sem `role`, `tabIndex`, `aria-*`, `onKeyDown`, `touch-action`); Tab pula o slider (teste de foco) | Trocar por **Cloudflare Turnstile** (invisível/gerenciado, acessível, gratuito) ou hCaptcha, validado no servidor. Para o login, nem pedir: só exigir após N falhas (rate limit + captcha adaptativo). Cadastro mantém verificação. | Manter o visual mas tornar acessível: `role="slider"`, `tabIndex=0`, setas/Enter/Space completam, `aria-valuenow`, mensagem "Verificado" em `aria-live`, `touch-action: pan-y`, pointer events em vez de mouse/touch, não cancelar o arrasto ao sair da trilha. Registrar que continua sendo só decorativo (sem validação no servidor). |
| L2 | Placeholders no lugar de labels; sem `autocomplete`; 14 px | medido: 0 labels em todos os inputs de login/cadastro; `autocomplete` vazio (console do Chrome também avisa); `fontSize 14px` | Labels visíveis flutuantes ou acima do campo, 16 px, `autocomplete="username"`/`current-password`/`new-password`/`given-name`/`family-name`/`email`/`tel`, `inputmode`, mostrar/ocultar senha, requisitos de senha à vista ("mín. 8 caracteres") | Adicionar `<label>` (pode ser `sr-only` + o placeholder mantido), `autoComplete`, `inputMode`, `text-base` no mobile |
| L3 | Erro cru em inglês, 12 px, sem foco/`role=alert`; mensagem do slider como erro de formulário | "Invalid email or password" (03); `Complete a verificação...` em 12 px `#D0011B` | Mapa de erros por código para pt-BR ("E-mail ou senha incorretos. Confira ou [recupere sua senha]"), caixa de erro com ícone, `role="alert"`, foco no primeiro campo inválido, erro inline por campo, não limpar o e-mail. Com slider substituído, o erro de verificação some. | Traduzir `Invalid email or password` no `loginCustomer`, 14 px, `role="alert"` |
| L4 | Campo "Telefone / E-mail / Usuário" promete 3 tipos de login | Placeholder; o cadastro só coleta e-mail (telefone opcional, usuário não existe) | Rótulo "E-mail ou telefone" (ou só o que o backend aceita de fato). Confirmar com backend se telefone loga. | Trocar o texto para "E-mail" se só e-mail funciona |
| L5 | Celular sem marca e sem saída | 04: nenhuma navegação, logo ou link para a loja; banner de cookies 25% da altura | Faixa laranja compacta no topo com wordmark + "← Voltar à loja"; campos começando no alto da tela (evita o teclado cobrir); cookies em barra de 2 linhas ou colapsada | Wordmark e link "Voltar" no topo do cartão; reduzir o banner |
| L6 | Cadastro longo e sem ajuda de senha | 05: 5 campos + 2 checkboxes + slider; sem indicador de força, sem mostrar senha; "Criar Conta" fica pálido até o slider (opacidade) sem explicar | Passo 1: e-mail + senha (com mostrar/ocultar e requisitos). Nome pode vir depois, no primeiro checkout. Login social (Google) como alternativa em 1 toque. Botão sempre habilitado com erro explicativo, não pálido. | Manter os campos, mostrar/ocultar senha, texto dos requisitos, botão sem aparência de desabilitado |
| L7 | Alvos de toque pequenos | Abas 146×30 px; "Esqueci minha senha" 292×16; checkboxes 13×13 | ≥ 44 px (abas 48 px, link com padding, checkbox 24 px com label clicável) | Aumentar abas e link para 44 px de altura |
| L8 | Contraste | "Entrar com senha" (aba) e botão: 3,12:1; "Arraste..." 4,22:1; foco dos inputs só troca a borda para o laranja | Tokens da seção 9 | Escurecer o laranja de texto/botão |
| L9 | Pós-cadastro sem boas-vindas | 10: redireciona para a home sem mensagem, sem mostrar as 100 moedas ganhas | Toast/faixa "Conta criada! Você ganhou 100 moedas", levar de volta para onde estava (`?next=`) | Toast simples |
| L10 | Fluxo "esqueci a senha" | `/esqueci-senha` (06, 07): título + campo e-mail + botão + voltar. Resposta neutra ("Se esse e-mail tiver uma conta, enviamos..."), correta para segurança. `/redefinir-senha` sem token: "Link inválido. Peça um novo link em Esqueci minha senha." sem link clicável (08) | Manter resposta neutra; adicionar contagem para reenviar ("Reenviar em 30 s"), dica "confira o spam", abrir o e-mail do usuário (links Gmail/Outlook), link clicável no estado inválido; após redefinir, logar automaticamente | Tornar "Esqueci minha senha" um link clicável na tela de link inválido |
| L11 | Título da aba "Vruumoto" em todas as páginas; sem `<h1>` na home | `document.title` | `generateMetadata` por rota ("Entrar — Vruumoto") | — |

O e-mail do "esqueci a senha" não foi verificado (domínio fictício).

---

## 4. Painel do cliente — `/conta`

Screenshots 11 a 17 e 36. Conta de teste logada.

### Estado atual
Desktop (15, 16, 17): sidebar com avatar/nome/e-mail e lista "MINHA CONTA" (Perfil, Endereços, Trocar Senha, Minhas Compras, Moedas) e painel à direita; limpo e consistente, sem overflow. Celular (11, 12): saudação "Olá, Teste" e abas horizontais com barra de rolagem visível e setas, painel branco com altura mínima fixa deixando bloco vazio.

### Seção a seção
| Seção | O que vi | Problema | Ideal | Mínima |
|---|---|---|---|---|
| Entrada (visitante) | `/conta` sem login mostra "Você ainda não entrou" com botão Entrar (36) | OK. O botão não leva `?next=/conta` (confirmar) | Voltar para `/conta` após o login | — |
| Geral/navegação | Aba inicial é "Minhas Compras" (a 4ª); no celular o rótulo "Minhas Compras" fica cortado e "Moedas" fora da tela; barra de rolagem e setas nativas visíveis (11) | Descoberta ruim; ordem confusa; **não existe "Sair" no celular** (só no menu hover do header desktop, texto 12 px) | Home da conta como grade de cartões (Pedidos, Moedas, Endereços, Dados e senha, Sair) no celular; no desktop manter sidebar com "Sair" visível; marcar a aba ativa e rolar até ela | Esconder a barra de rolagem (`scrollbar-width: none`), adicionar fade na borda, mover o "Sair" para o fim das abas; abrir em "Perfil" ou em "Minhas Compras" mas na primeira posição |
| Perfil | Nome, Sobrenome, e-mail (somente leitura, cinza), Telefone, Sexo (rádios), Data de nascimento (12) | Sem labels (só placeholder), e-mail não editável sem explicar por quê, "Sexo" opções Masculino/Feminino/Outros sem "Prefiro não informar", data com formato do navegador (`dd/mm/aaaa` ok), "Salvar alterações" sem feedback testado | Labels, máscara de telefone, "Prefiro não informar" (LGPD: dado sensível opcional), toast de sucesso, botão só ativo quando algo muda | Labels visíveis + toast |
| Endereços | Estado vazio "Nenhum endereço salvo ainda." + "+ Adicionar endereço"; formulário com Apelido, Nome, Sobrenome, Telefone, CEP, "Endereço completo", Complemento, Cidade, UF, "Definir como padrão" (13, 14) | **Digitar o CEP não preenche nada** (testei 53110-000); falta Número e Bairro como campos próprios (o checkout depois exige "Bairro" para boleto); nada obrigatório/validado; CEP e telefone como texto sem `inputmode`; sem labels | CEP primeiro, busca automática (ViaCEP/BrasilAPI) preenchendo rua, bairro, cidade, UF; foco vai para Número; Complemento; nome/telefone herdados do perfil; validações em linha | CEP com autopreenchimento + campo Número + `inputmode="numeric"` |
| Trocar Senha | Três campos só com placeholder; validação "A nova senha precisa ter pelo menos 8 caracteres." aparece em vermelho no topo (17) | Depois de digitar, não dá para saber qual campo é qual; erro no topo, longe do campo; sem mostrar/ocultar | Labels, mostrar/ocultar, requisitos em tempo real, toast e "Sair dos outros dispositivos" | Labels |
| Minhas Compras | Chips de filtro (Todos, Aguardando pagamento, Pago, Reembolsado, Cancelado) e "Nenhum pedido nesta categoria." (11, 15) | Estado vazio sem ação nem ilustração; usa o mesmo texto quando a conta nunca comprou; chips 30 px; não consegui ver um pedido real (conta nova; não finalizei pedido) | Vazio com ícone, texto "Você ainda não fez pedidos" e botão "Ver ofertas do dia"; cada pedido com status, rastreio e "comprar de novo"; **não avaliado**: lista com dados, detalhe, rastreio, fatura | Vazio com link para a loja |
| Moedas | Cartão "100 moedas disponíveis" e Extrato "Bônus de cadastro, 12/12/2026, +100" (12, 16) | Não explica quanto vale uma moeda, validade, como usar; no carrinho aparece "Saldo: ... moedas" (nunca resolve) e no checkout só "Moedas Resgatadas - R$ 0,00" | Valor em reais ("100 moedas = R$ 1,00"), regra de uso e validade, atalho "Usar no carrinho" | Uma linha explicativa + corrigir o "..." |
| Botões sem função | Nenhum botão morto encontrado na conta | — | — | — |

Textos em inglês: nenhum na conta. Placeholders genéricos: nenhum. Layout: sem overflow horizontal em nenhum dos viewports.

---

## 5. Home — `/` (screenshots 20, 22)

- Desktop: carrossel (hoje caindo no banner estático, ok) com texto branco sobre imagem movimentada ("Ofertas do dia com frete grátis" sobre disco de freio/amortecedor) sem overlay de contraste garantido; dois cartões laterais ("Frete Grátis acima de R$ 50", "Cupons exclusivos todo dia") parecem botões mas não são links; grade "Descobertas do Dia" com 4 cards ocupando 4/6 da largura; 3 dos 4 produtos com placeholder "Sem foto"; o bloco "Serve na Minha Moto?" tem "Mont..." truncado no celular e `<select>` sem nome acessível (Lighthouse `select-name`).
- Atalhos de categoria com rótulo 11 px cinza `#757575` sobre `#F5F5F5` (4,23:1, falha AA; Lighthouse acusou 19 elementos).
- Celular: header com 3 ícones de 24×25 px (home, carrinho, ajuda) sem rótulo (Lighthouse `link-name`); a bottom nav repete Início e Carrinho (ícones duplicados nas duas barras); bottom nav sem estado ativo nem `aria-current`, sem contador do carrinho; **não há menu de categorias** (só 6 atalhos de busca).
- Rodapé: links todos para páginas 404; bandeiras de pagamento são texto em chips; "Instalar app" + QR code no desktop. Rodapé não aparece no celular? (ele aparece depois da grade, abaixo da bottom nav; não verificado em detalhe).
- Performance: LCP 3,56 s (TTFB 385 ms, atraso de carregamento 447 ms, duração 2,7 s por imagem de 878 KB), CLS 0,02. O logo PNG de 561 KB é carregado em toda página.

Proposta ideal: carrossel com overlay gradiente escuro à esquerda, CTA claro em cada slide, imagens AVIF/WebP via `next/image` com `priority` só no primeiro slide, `srcset` e dimensões; categorias em chips roláveis fixos abaixo do header; "Serve na minha moto?" lembrado e aplicado como filtro persistente com chip "Minha moto: CG 160" em todas as listagens. Mínima: `next/image` no hero e no logo (SVG), `aria-label` nos ícones do header, selects com `aria-label`.

---

## 6. Busca e listagem — `/busca` (23, 24, 25, 42)

- Com resultado ("kit relação"): título "Resultados para “kit relação”" + cards. Sem contagem, filtros, ordenação, faixa de preço, compatibilidade com a moto, nem chips da busca. Catálogo demo tem 4 produtos, então a busca por "kit relação" devolve 1.
- Sem resultado ("zzzxxyy"): "Nenhum produto encontrado." + link "Ver todos os produtos". Faltam sugestões ("Tente 'pneu', 'óleo'"), categorias populares, correção ortográfica.
- Sem busca (`/busca`): "Todos os produtos" ordem fixa.
- Busca por categoria usa `?categoria=pneus-%26-c%C3%A2maras`: slug com `&` e acentos (frágil; vira `%26`); não valida se a categoria existe.
- Campo de busca no header: não tem autocomplete/sugestões; no celular o ícone de lupa e o campo repetem a bottom nav "Busca".
Ideal: sugestões ao digitar (produtos, categorias, motos), filtros em bottom sheet (preço, moto, marca, estoque, "entrega expressa"), contagem, ordenação, chips ativos removíveis, histórico recente; vazio com 3 sugestões clicáveis e CTA de WhatsApp. Mínima: contagem + vazio com categorias clicáveis + slugs sem `&`.

---

## 7. PDP — `/produto/[slug]` (26, 27, 28 a 31, 40)

Bom: preço grande com Pix destacado, parcelamento, "82 em estoque", ficha técnica completa (SKU, OEM, EAN, compatibilidade), "Envio de Satuba - AL", barra fixa "Adicionar / Comprar" no celular, toast "O produto foi adicionado ao seu carrinho!" e selo "1" no carrinho do header.
Problemas:
- **"Adicionar" abre um sheet "Aplicação" com variação pré-selecionada e pede "Confirmar"** (2 toques, e o botão fica pálido ~300 ms; o toast aparece sobre a foto). "Comprar" abre o mesmo sheet com "Comprar Agora". O sheet não tem título, botão de fechar (só o fundo) nem foco preso.
- "Aplicação" mistura variação de compra com compatibilidade: a primeira opção "Honda CB 300F Twister" está desabilitada (esgotada) sem explicação; a opção selecionada tem o triângulo de canto cortando o texto "(2016-2026)".
- Barra "Serve na Minha Moto?" ocupa o topo da PDP antes da foto; não informa se **este produto serve na moto escolhida** (a resposta mais importante).
- Uma foto só, sem galeria/zoom; sem breadcrumb; sem "X vendidos" nem nota média perto do título (a loja nova não tem avaliações; o bloco mostra "Este produto ainda não tem avaliações" + formulário aberto para qualquer um avaliar, inclusive quem não comprou); `h3` pulando nível (Lighthouse `heading-order`); links de compartilhar com contraste insuficiente; botão de ajuda "?" repetido (header e barra fixa) com `link-name` faltando.
- "Calcular frete e prazo": campo CEP 128 px sem máscara/`inputmode`.
- Sem fotos de produto reais em 3 de 4 produtos do catálogo (placeholder "Sem foto").
- Lighthouse celular: acessibilidade 86, boas práticas 100, SEO 100.
Ideal: bloco de compatibilidade ("Serve na sua CG 160 ✓") no topo, variação como chips na própria página, 1 toque para "Adicionar" com mini-carrinho/desfazer, galeria com swipe, avaliações só de compradores verificados, "Comprar de novo", frete automático por CEP salvo. Mínima: pular o sheet quando só há uma variação válida pré-selecionada (ou usar o chip da página), `aria-label` nos ícones, corrigir o canto cortado do chip.

---

## 8. Carrinho e checkout — `/cart`, `/checkout` (32, 33, 35, 41, 43)

**Carrinho (visitante vazio, 35):** "Seu carrinho está vazio." + "Voltar às compras" ok.
**Carrinho (com item, 32):** loja agrupada ("Vruumoto Oficial | Conversar"), item com seletor de variação, stepper de 28 px, "Remover" 16 px de altura, checkboxes de 13 px (item, loja, cupons, moedas), "Selecionar Tudo" + total + "Finalizar Compra" fixos. Problemas: "Cupom da Loja (acima de R$ 50)" aparece marcado, mas a API responde `400 The promotion code CUPOMLOJA5 is invalid` (console); "Moedas — Saldo: ... moedas" nunca resolve; sem frete/desconto no total do rodapé; para uma loja de um vendedor só, seleção por item e "Selecionar Tudo" são ruído (herança de marketplace).
**Checkout (33, 41):** "Carregando..." em texto puro de 4 a 7 s (sem skeleton); depois, uma página única: Endereço, Pacotes, Modalidade de Envio, Forma de Pagamento, Resumo, "Fazer Pedido →".
- **Pré-preenchimento falso** (item 2 do resumo) e CPF sem máscara/validação (campo "CPF (obrigatório para Pix/Boleto/Cartão)"), "Bairro (obrigatório para Boleto)" separado do endereço, e-mail repetido como campo editável.
- **Totais incoerentes** (item 1 do resumo): "Frete R$ 14,90 → R$ 0,00" vs "Total do Frete R$ 14,90 / Desconto de Frete − R$ 0,00 / Pagamento Total R$ 128,84". Pix "10% OFF EXTRA" com desconto R$ 0,00.
- "Expresso Local (Motoboy) — indisponível para este CEP" explica o motivo, mas o CEP é o falso da Paulista. "Retirar na Loja — grátis, Loja Física Matriz" com origem em Satuba-AL.
- "Carteira Digital — indisponível nesta fase" aparece como opção cinza (ruído; ocultar).
- O botão "Fazer Pedido →" não reforça o valor nem o método ("Pagar R$ 102,55 com Pix"); sem indicador de passos, sem selo de segurança perto do botão.
Ideal (checkout de 1 coluna, 3 blocos com resumo fixo): 1) Contato + CPF, 2) Entrega (CEP primeiro, autopreenche, endereço salvo selecionável), 3) Pagamento (Pix aberto por padrão com preço final já descontado), com o total sempre coerente e a economia explicada; botão "Pagar R$ X com Pix"; skeleton; checkout de convidado. Mínima: remover os valores de endereço padrão (mostrar vazio), mostrar o total real em um lugar só (e consertar o cupom/Pix/frete grátis no backend), skeleton, `inputmode`/labels.

---

## 9. Navegação mobile, rodapé e páginas institucionais (22, 21, 34)

- Bottom nav (Início, Busca, Carrinho, Eu): ok e simples, mas sem ativo, sem badge e redundante com o header. Alvos de 53 px de altura (ok). Some na PDP (barra de compra assume), correto.
- Header mobile: home/carrinho/ajuda de 24×25 px, abaixo de 44 px.
- Rodapé: 17 de 17 páginas institucionais retornam 404 (a rota depende de páginas cadastradas no admin e a demo não tem nenhuma). A página 404 em si (34) é boa: ícone, texto e "Voltar para a Home".
- Banner de cookies: três botões ("Aceitar todos", "Só essenciais", "Personalizar") com peso visual equilibrado (bom para LGPD), mas ocupa 25% da altura no celular e vem na frente de tudo no login; "Personalizar" é texto sublinhado de 36 px.
Ideal: criar as páginas mínimas (Entrega, Trocas, Pagamento, Política de privacidade, Cookies, Termos, Fale conosco com WhatsApp) antes de divulgar; ocultar do rodapé o que não existe (Carreiras, Blog, Imprensa, Marketing e Afiliados, Vendedores Oficiais, Como Vender são de marketplace). Mínima: cadastrar as 4 páginas legais (privacidade, cookies, termos, trocas) e esconder os links restantes.

---

## 9b. Identidade da marca no Instagram (`@vruumoto`) e onde a loja destoa

**Limite de acesso:** o navegador abriu o perfil público (HTTP 200), mas o Instagram sobrepôs um modal "Veja fotos, vídeos e muito mais de vruumoto / Cadastre-se / Entrar". Não criei conta, não entrei e não contornei o modal. Usei só o que a prévia pública mostra sem login: metadados og:, bio, foto de perfil, destaques e a primeira linha de miniaturas (escurecidas pelo modal). Não vi legendas, a grade completa nem Reels abertos. Screenshot: `50-instagram-vruumoto.png`.

**O que a marca comunica lá (observado):**
- Bio: "Distribuidora de peças para motoboys · Preço baixo é na Vruumoto! · Nosso mundo gira em cima de duas rodas! · Chama no zap". Link `wa.me/558298256108`. ~3,5 mil seguidores, 104 posts.
- Tom de voz: informal, direto, de rua, com emojis, foco em **preço baixo** e em **motoboy** (profissional que vive da moto), canal principal **WhatsApp**.
- Identidade visual: avatar **preto/carvão com brilho laranja** e o wordmark itálico em negrito branco/laranja; miniaturas em **fundo escuro com iluminação quente laranja**; um **mascote 3D** (homem careca de polo preta com "VRUUMOTO" bordado, polegar para cima) e fotos de pessoas reais (o "dono/tropa") em oficina; destaques do perfil: Suporte (Contato), Nossa história, Objetivo, A tropa, Peças (rótulos brancos sobre ícone escuro).
- Público: motoboy/entregador, preço e rapidez, relação pessoal ("a tropa").

**Onde a loja destoa:**
| Instagram | Loja hoje | Proposta |
|---|---|---|
| Base **escura e quente** (preto/carvão + laranja) com brilho | Base **branca/cinza clara** estilo marketplace (Shopee), laranja só em botões e header | Adotar superfícies escuras nos pontos de marca (hero, faixa "Serve na minha moto?" que já é escura, login split, rodapé) e manter o miolo claro para leitura de preço/ficha. O admin login pode usar o fundo carvão `#171412` com o wordmark. |
| Wordmark itálico com peso, em branco/laranja sobre escuro | PNG de 561 KB, só no header laranja; some no login do celular; admin com ícone do Medusa | Wordmark em SVG em toda tela de entrada (login da loja, login do admin, cookies/404) |
| Mascote 3D e rostos reais ("a tropa", "Nossa história") | Nenhuma pessoa nem mascote em lugar nenhum; 3 de 4 produtos "Sem foto"; slogan genérico | Mascote/foto da equipe na tela de login, estados vazios (carrinho, pedidos, busca sem resultado, 404) e hero; seção "A tropa" já existe como destaque no Instagram, falta como página institucional |
| Tom informal ("Preço baixo é na Vruumoto!", "Chama no zap") | Texto neutro de marketplace, erros em inglês, "Pacotes", "Cupom do Vendedor", links para Carreiras/Blog/Imprensa | Microcopy de rua e curto: "Bora entrar?", "Peça certa, rápido", "Deu ruim: e-mail ou senha não batem"; trocar jargão de marketplace |
| **WhatsApp** como canal de venda/suporte (link na bio, destaque "Suporte") | Só "Conversar" no carrinho e o ícone "?" que leva à página de ajuda (404). Nenhum botão de WhatsApp no login, PDP ou checkout | Botão flutuante/linha fixa "Falar no WhatsApp" (`wa.me/558298256108`) em login, erro, checkout e 404; "Esqueci minha senha" com alternativa "Chama no zap" |
| Foco em **preço baixo** | Preço grande (bom), mas desconto Pix/frete grátis incoerentes no checkout | Corrigir os totais (item 1 do resumo) e mostrar economia ("De R$ 189,90 por R$ 113,94") perto do botão |
| Fotos de produto/estilo premium escuro | Fotos de estúdio em fundo bege claro (a única que existe), sem fundo escuro nem padrão | Definir 1 estilo fotográfico (fundo carvão, luz quente lateral, peça centralizada) e aplicar nas 4 fotos faltantes; mesmo recorte quadrado 1:1 |

Consequência para os tokens abaixo: o laranja vivo `#FF5A1F` e o carvão quente `#171412` / `#221D1A` já fazem parte da identidade; deixam de ser "extras de modo escuro" e viram **tema de marca "Vruumoto Noite"** para hero, logins e rodapé (modo escuro só nas superfícies de marca, sem trocar o miolo da loja para dark).

---

## 9c. Comparação com o padrão de marketplace (Shopee como referência de layout/UX, não de marca)

Papéis: **Shopee = referência de layout e de padrões de interação** (vitrine densa, card de produto, busca, atalhos, carrinho, PDP, conta, login com pouco atrito); **Instagram @vruumoto = identidade** (cor, tom, foto, público; ver 9b). Nada da marca Shopee (logo, nome, laranja exato, ilustrações, textos) deve ser copiado.

**O que consegui observar da Shopee (sem login, sem criar conta):** só texto da página pública `/buyer/login` em 390 px. A home abriu direto numa tela anti-robô ("Verifique para continuar / Arraste para completar o quebra-cabeça"); **não tentei resolver nem contornar**. Uma tentativa de fechar o seletor de idioma/cookies na tela de login foi negada pelo classificador de permissões, então parei de interagir com o site e **não vi a home, a PDP nem o painel da Shopee**. O restante da comparação abaixo vem de padrões de marketplace conhecidos e está marcado como "padrão conhecido (não observado hoje)". O screenshot `61-shopee-login-mobile.png` só mostra o modal de idioma/cookies.

Observado no login da Shopee (texto): campo de usuário/e-mail/telefone e senha, "Forgot?" ao lado da senha, botão "ENTRAR", "Stay Signed In", **"Fazer login com SMS"**, "OU", **botões Facebook e Google**, "Novo na Shopee? Cadastrar", links de ajuda e políticas no rodapé da própria tela de login. **Não há slider de verificação no fluxo normal**; o quebra-cabeça só aparece quando o tráfego parece robô (como na home).

| Tela | Padrão do marketplace | Vruumoto hoje | Atrás em usabilidade | Vale adotar (com a identidade Vruumoto) |
|---|---|---|---|---|
| Login | Entrar por SMS/código, Google/Facebook em 1 toque, "manter conectado", captcha só sob suspeita, links de ajuda e políticas na própria tela | Só senha, slider **sempre**, sem social, sem "manter conectado", ajuda e políticas dão 404 | Slider em 100% dos logins quebra a expectativa de quem já compra em marketplace; falta alternativa sem senha; no celular a tela some a marca | Login por código no WhatsApp/SMS (combina com o canal de WhatsApp da marca), botão Google, captcha adaptativo (Turnstile) |
| Cadastro | Telefone (ou e-mail) + código; nome depois; criar conta em 1 tela curta | 5 campos + 2 checkboxes + slider (~10 interações) | Mais longo que o padrão; sem verificação de contato | Cadastro por telefone com código, nome no 1º checkout |
| Home | Hero + tiles, atalhos de categoria, ofertas relâmpago com contador, vitrine em 2 colunas com selos (desconto, frete grátis, vendidos) | Hero + 2 tiles e atalhos já seguem (bom); sem contador de oferta ativo (código `FlashSaleCountdown` existe, não vi na home), 4 produtos, sem foto em 3 | Vitrine vazia/sem foto quebra a promessa de marketplace; cards sem "vendidos"/avaliação/desconto percentual | Selo de desconto (%) e "X vendidos" no card; ofertas relâmpago visíveis; fotos nos 4 produtos |
| Busca | Sugestões ao digitar, histórico, filtros e ordenação, contagem | Só Enter e lista | Maior lacuna de eficiência | Ver seção 6 |
| PDP (padrão conhecido, não observado hoje) | Galeria com várias fotos, estrelas + "X avaliações · Y vendidos" junto ao título, cupons da loja, frete por CEP, barra fixa Chat/Carrinho/Comprar | Uma foto, sem estrelas/vendidos, frete por CEP ok, barra fixa ok | Prova social ausente perto do preço | Nota e vendidos no topo (esconder enquanto zerado, mostrando "Novo"), galeria |
| Carrinho/Checkout (padrão conhecido) | Resumo de valores sempre coerente, cupons e moedas com saldo visível, endereço salvo selecionável | Totais incoerentes, saldo "..." e endereço falso pré-preenchido | Quebra de confiança | Ver itens 1 e 2 do resumo |
| Minha conta (padrão conhecido) | Cabeçalho do perfil com atalhos por status do pedido (Pagar, Enviar, Receber, Avaliar), moedas e cupons em destaque, "Sair" no fim da lista | Abas simples, sem atalho por status, sem "Sair" no celular | Navegação por abas escondidas no celular | Cartões de status no topo da conta, Moedas com valor explicado, "Sair" visível |
| Rodapé/ajuda (observado no login da Shopee) | Ajuda, Como Comprar, Pagamento, Devolução, Fale com a gente sempre acessíveis | Todos 404 | Sem canal de ajuda | Páginas mínimas + WhatsApp |

Onde a Vruumoto **não** deve imitar o marketplace: jargão de vendedor/pacotes (uma loja só), seleção por item no carrinho, links de Carreiras/Blog/Imprensa/Afiliados sem conteúdo.

---

## 10. Sistema visual proposto (unifica loja, conta, checkout e admin)

Problema de base: `#FF5A1F` serve como fundo de botão com texto branco (3,12:1) e como cor de texto/link (3,12:1). Solução: **separar o laranja de marca (superfícies grandes, ícones, gradiente) do laranja de ação/texto (escurecido)**. O header com gradiente `#E8440A → #FF7A33` com texto branco também falha na ponta clara (2,60:1); o texto do header (logo/ícones/links) deve ficar na faixa escura ou usar um gradiente mais curto.

### Tokens (DTCG simplificado; OKLCH + hex)
```json
{
  "color": {
    "primitive": {
      "orange-50":  { "$value": "oklch(97.4% 0.015 55)", "$hex": "#FFF4ED" },
      "orange-100": { "$value": "oklch(94.8% 0.029 51)", "$hex": "#FFE9DD" },
      "orange-400": { "$value": "oklch(75.3% 0.157 43)", "$hex": "#FF8A57" },
      "orange-500": { "$value": "oklch(68.2% 0.211 38)", "$hex": "#FF5A1F", "$description": "marca: só superfície/ícone/gradiente, nunca texto fino" },
      "orange-600": { "$value": "oklch(62.1% 0.208 36)", "$hex": "#E8440A" },
      "orange-700": { "$value": "oklch(57.6% 0.198 36)", "$hex": "#D43A00", "$description": "ação com texto branco: 4,77:1" },
      "orange-800": { "$value": "oklch(55.3% 0.174 38)", "$hex": "#C2410C", "$description": "texto/link/borda de foco sobre branco: 5,18:1" },
      "orange-950": { "$value": "oklch(38.6% 0.130 37)", "$hex": "#7A1F00" },
      "neutral-0":  { "$value": "oklch(100% 0 0)", "$hex": "#FFFFFF" },
      "neutral-100":{ "$value": "oklch(97.0% 0 90)", "$hex": "#F5F5F5" },
      "neutral-600":{ "$value": "oklch(48.5% 0 90)", "$hex": "#5F5F5F" },
      "neutral-900":{ "$value": "oklch(23.9% 0 90)", "$hex": "#1F1F1F" },
      "teal-700":   { "$value": "oklch(51.9% 0.095 179)", "$hex": "#007A6A" },
      "green-700":  { "$value": "oklch(52.7% 0.137 150)", "$hex": "#15803D" },
      "red-700":    { "$value": "oklch(50.0% 0.182 30)", "$hex": "#B42318" }
    },
    "semantic": {
      "surface": "{neutral-100}", "surface-raised": "{neutral-0}", "text": "{neutral-900}", "text-muted": "{neutral-600}",
      "brand": "{orange-500}", "action": "{orange-700}", "action-hover": "{orange-800}", "action-text": "{neutral-0}",
      "link": "{orange-800}", "focus-ring": "{orange-800}", "tint": "{orange-100}",
      "success": "{green-700}", "shipping": "{teal-700}", "danger": "{red-700}", "placeholder": "#6B7280"
    }
  }
}
```
CSS (Tailwind 3: variáveis em `:root`, referenciadas no `tailwind.config.ts`; fallback hex já é o próprio valor, e o `oklch()` fica na versão moderna):
```css
:root{
  --brand:#FF5A1F; --action:#D43A00; --action-hover:#C2410C; --link:#C2410C; --focus:#C2410C;
  --tint:#FFE9DD; --surface:#F5F5F5; --surface-raised:#fff; --text:#1F1F1F; --text-muted:#5F5F5F;
  --success:#15803D; --shipping:#007A6A; --danger:#B42318; --placeholder:#6B7280;
}
@supports (color: oklch(0 0 0)){
  :root{ --brand:oklch(68.2% .211 38); --action:oklch(57.6% .198 36);
         --action-hover:color-mix(in oklch, var(--action), black 12%);
         --link:oklch(55.3% .174 38); --focus:var(--link); --tint:oklch(94.8% .029 51); }
}
@media (color-gamut:p3){ :root{ --brand:oklch(68.2% .225 38); } } /* destaque mais vivo só em P3 */
```
Tema de marca "Noite" (ver 9b), aplicado só em hero, login split (lado esquerdo), login do admin, rodapé e 404: fundo `--night:#171412` (`oklch(19.4% .006 56)`), cartão `#221D1A`, texto `#EDE7E3` (14,97:1), acento `#FF8A5C` (7,90:1) e brilho radial laranja `radial-gradient(60% 50% at 20% 0%, oklch(68% .21 38 / .35), transparent)`, com grão leve opcional. Botão primário sobre fundo escuro: `--brand #FF5A1F` com texto `#171412` (5,88:1), não branco.
Modo escuro de miolo: a loja é `light only` de propósito (`color-scheme: light only`). Se um dia houver, superfícies `#171412 / #221D1A / #2E2723` (elevação = mais claro), texto `#EDE7E3` e acento `#FF8A5C`; ver pares abaixo. O admin segue o tema do Medusa, só troca o acento.

### Contraste medido (WCAG 2.2 e APCA Lc)
| Par | WCAG | APCA | Veredito |
|---|---|---|---|
| Hoje: branco sobre `#FF5A1F` (botões, aba ativa) | 3,12:1 | −62,4 | **Reprova AA** (texto normal) |
| Hoje: `#FF5A1F` sobre branco (links/aba) | 3,12:1 | 57,0 | **Reprova AA** |
| Hoje: branco sobre gradiente `#E8440A` / `#FF7A33` | 3,99 / 2,60 | −71,3 / −55,2 | Reprova na ponta clara |
| Hoje: `#757575` sobre branco / sobre `#F5F5F5` | 4,61 / 4,23 | 72,0 / 66,1 | Borderline / **reprova** (rótulos 11 px) |
| Hoje: placeholder `#9CA3AF` sobre branco | 2,54:1 | 49,8 | **Reprova** (3:1 de componente) |
| Hoje: `#00BFA5` (frete grátis) sobre/sob branco | 2,33:1 | 45,4 | **Reprova** |
| Hoje: verde Pix `#16A34A` sobre branco | 3,30:1 | 59,7 | Só serve em texto grande/negrito |
| Hoje: `#D0011B` (erro) sobre branco | 5,67:1 | 75,5 | Passa |
| Hoje: texto `#222` sobre `#F5F5F5` | 14,59:1 | 96,9 | Passa |
| **Novo:** branco sobre `#D43A00` (botão) | **4,77:1** | −77,1 | Passa AA |
| **Novo:** branco sobre `#C2410C` (hover/link) | **5,18:1** | −79,9 | Passa AA |
| **Novo:** `#C2410C` sobre branco (link/aba/foco) | **5,18:1** | 74,5 | Passa AA |
| **Novo:** `#C2410C` sobre `#FFF4ED` | 4,79:1 | 69,1 | Passa AA |
| **Novo:** `#5F5F5F` sobre `#F5F5F5` | 5,86:1 | 75,8 | Passa AA |
| **Novo:** placeholder `#6B7280` sobre branco | 4,83:1 | 73,6 | Passa AA |
| **Novo:** `#007A6A` sobre branco (frete grátis) | 5,26:1 | 75,6 | Passa AA |
| **Novo:** `#15803D` sobre branco (Pix) | 5,02:1 | 74,2 | Passa AA |
| `#1F1F1F` sobre `#FF5A1F` (alternativa: manter o laranja vivo com texto escuro) | 5,29:1 | 44,4 | Passa WCAG, mas APCA baixo; só para botão grande |
| Escuro: `#EDE7E3` sobre `#171412` | 14,97:1 | −92,1 | Passa |
| Escuro: `#FF8A5C` sobre `#171412` | 7,90:1 | −56,0 | Passa |
| Escuro: `#A8A29E` sobre `#221D1A` | 6,62:1 | −50,6 | Passa |

Obs.: `#D43A00` é visualmente próximo do laranja atual (só 11 pontos de luminosidade OKLCH abaixo), então o botão continua "laranja Vruumoto" e não vira marrom. A marca viva `#FF5A1F` permanece no logo, gradiente do header (com texto branco apenas na faixa escura), ícones e selos.

### Tipografia
Hoje: pilha de sistema (-apple-system, Segoe UI, Roboto, Helvetica, Arial), 11–14 px em rótulos e campos. Proposta: manter a pilha de sistema (zero custo de LCP, bom no celular de entrada) ou uma variável única (Inter/Geist variable, `font-display: swap`, subset latin) se a marca pedir personalidade; títulos em `font-weight: 800` + `letter-spacing: -0.01em` (combina com o wordmark itálico); escala fluida `--text-body: clamp(.9375rem, .9rem + .2vw, 1rem)`, **campos e botões a 16 px** (evita zoom do iOS), mínimo de 12 px para texto de apoio (hoje há 11), `font-variant-numeric: tabular-nums` em preços, totais e extrato de moedas, linha de 45–75 caracteres na ficha técnica.

### Botões e campos (especificação)
- Primário: fundo `--action`, texto branco 16/600, altura 48 px (44 mínimo), raio 8 px, hover `--action-hover`, `:active` escala .98, `:disabled` mantém contraste do texto e mostra a razão ao lado (não só opacidade), foco `outline: 3px solid var(--focus); outline-offset: 2px`.
- Secundário: borda `--action` 1.5 px, texto `--link`, fundo `--tint` no hover.
- Campo: label visível acima (14/500, `--text`), caixa 48 px, borda `#8A8A8A` (≥ 3:1), 16 px, mensagem de erro abaixo com ícone + texto `--danger`, `aria-invalid`, `aria-describedby`; ajuda ("mín. 8 caracteres") em `--text-muted` 13 px.
- Chips/abas: alvo 44 px, estado ativo com cor + sublinhado/ícone (não só cor).
- Estados: skeleton (já existe a classe `.shimmer`, usar no checkout e na PDP), vazio com ação, erro com saída, sucesso com toast `role="status"`.

### Movimento (gatilho → propriedades → duração → curva → reduzido)
| Animação | Gatilho | Propriedades | Duração | Curva | `prefers-reduced-motion` |
|---|---|---|---|---|---|
| Adicionar ao carrinho | Confirmar no sheet | ícone do carrinho: `transform: scale(1→1.2→1)` + badge fade-in; toast sobe 8 px | 200 ms (ícone), 250 ms (toast) | spring `linear()` curta | só fade, sem escala |
| Bottom sheet "Aplicação" | tocar Adicionar/Comprar | `transform: translateY(100%→0)`, fundo `opacity 0→.4` | entrada 280 ms, saída 180 ms | `cubic-bezier(.2,.8,.2,1)` | fade 120 ms |
| Verificação (se mantiver o slider) | completar | peça vira verde, ✓ com `scale .6→1` | 150 ms | ease-out | troca instantânea |
| Erro de formulário | submit inválido | campo recebe borda `--danger` + shake de 4 px (1 vez) e foco | 160 ms | ease-in-out | sem shake, só borda |
| Troca de aba da conta | toque | conteúdo `opacity 0→1` + `translateY(4px→0)` | 150 ms | ease-out | só opacity |
| Skeleton | carregando | `.shimmer` (já existe) | 1,4 s loop | linear | desligar a animação, manter cor sólida |
| Carrossel da home | autoplay | `transform: translateX` | 400 ms a cada 6 s, pausa ao toque/foco/hover | ease-in-out | **sem autoplay**, setas e pontos visíveis |
| Foto da PDP | tocar o card na listagem | View Transition da imagem (cross-document) | 300 ms | ease-in-out | desligado |
Hoje o CSS não tem nenhuma regra `prefers-reduced-motion` (0 regras medidas); o carrossel e o `shimmer` ignoram a preferência.

---

## 11. Métricas medidas

| Métrica | Resultado | Observação |
|---|---|---|
| Lighthouse celular — Home | Acessibilidade **87**, Boas práticas 100, SEO 100 | Falhas: `color-contrast` (19 nós), `link-name` (2), `select-name` (3). |
| Lighthouse celular — PDP | Acessibilidade **86**, Boas práticas 100, SEO 100 | `color-contrast` (17), `heading-order` (1), `link-name` (4), `select-name` (3). |
| Lighthouse celular — Login | Acessibilidade **95**, Boas práticas 100, SEO 100 | `color-contrast` (5: aba, botão, slider, link e botão do cookie). |
| Performance Lighthouse (nota) | **não medida** | A ferramenta disponível exclui o eixo "performance". Substituído por trace (abaixo). |
| Trace home, celular emulado (Fast 4G, CPU 4×) | LCP **3,56 s**; TTFB 385 ms; atraso de carregamento 447 ms; duração 2,7 s; CLS **0,02** | LCP é a imagem do hero (878 KB). INP não medido (sem interação com trace). |
| Peso de imagens | logo 561 KB (2172×724 → exibe ~180 px); hero 878 KB; produto 818 KB (1024² → 166 px) | Sem WebP/AVIF/srcset, imagens servidas de `/images` e `/icons` sem `next/image`. |
| Contraste dos pares principais | ver tabela da seção 10 | WCAG 2.2 e APCA. Reprovam: botão e link de marca (3,12), gradiente do header (2,60 na ponta), frete grátis (2,33), placeholder (2,54), cinza de rótulo em `#F5F5F5` (4,23). |
| Alvos de toque < 44 px (celular) | Login: abas 146×30, campos 38, botão 40, link 16, cookies 36 a 38; Home: header 24×25 (×3), selects 32; PDP: share/favoritar 24, chips 34, CEP/Calcular 34, stepper 32, chips de avaliação 26, enviar 36; Carrinho: stepper 28, remover 16, checkboxes 13; Checkout: campos 34, botão 48 (ok), checkboxes 13; Conta: abas 38, chips 30 | A bottom nav (53 px) e o botão "Entrar/Fazer Pedido" estão ok. |
| Passos/cliques — Tarefa 1: achar uma peça pela busca e chegar à PDP (celular) | **3 toques + digitação**: tocar no campo → digitar "kit relação" → Enter → tocar no card. Por atalho de categoria: **2 toques** (atalho → card). | Sem sugestão ao digitar; o resultado só aparece com Enter. |
| Tarefa 2: adicionar ao carrinho e ir ao checkout (celular, logado) | **4 toques** pelo caminho "Adicionar": Adicionar → Confirmar (sheet) → ícone do carrinho (24 px) → Finalizar Compra, e depois **4 a 7 s** de "Carregando...". Por "Comprar": Comprar → Comprar Agora = **2 toques** até o checkout. | Deslogado, soma o login (ver tarefa 3). |
| Tarefa 3: criar conta (celular, a partir da home) | **≈ 10 interações**: Eu → Entrar → aba Cadastrar-se → 4 campos obrigatórios (nome, sobrenome, e-mail, senha) → 1 checkbox → 1 arrasto de slider → Criar Conta; +1 no 1º acesso (banner de cookies). | Sem teclado numérico, sem autopreenchimento. |
| Nielsen 1–5 (loja) | ver tabela abaixo | |
| `prefers-reduced-motion` | **0 regras** no CSS carregado | Carrossel e shimmer ignoram. |
| Foco visível no teclado | **Parcial**. Inputs: outline sólido 2 px laranja (ok). Botões, abas e links: `outline: auto 1px` padrão do navegador (fraco, e some em fundo laranja). **Slider fora da ordem de Tab.** | Testado no `/login` com Tab. |
| Console | Erros: `401` esperado no login com senha errada; `400 promotions CUPOMLOJA5 invalid` em `/cart` e `/checkout`; aviso do Chrome de `autocomplete` ausente; 404 nas páginas institucionais. | Sem erros no admin login. |
| Overflow horizontal | **0 px** em login, conta, home, PDP em 390 e 1440 | OK. |
| Links quebrados | 17 de 17 páginas `/institucional/*` retornam 404 | Todos os demais links do menu e atalhos responderam 200. |

### Nielsen (1 a 5; loja inteira, foco no celular)
| Heurística | Nota | Justificativa |
|---|---|---|
| 1. Visibilidade do estado do sistema | 3 | Toast e badge do carrinho bons; "Carregando..." solto, "Saldo: ..." travado, sem indicador de passos. |
| 2. Correspondência com o mundo real | 4 | Linguagem de motoboy ("Serve na minha moto?", Pix, entrega expressa) é ótima; erro em inglês e jargão de marketplace (vendedor, pacotes). |
| 3. Controle e liberdade | 3 | Sheet sem X, sem "Sair" no celular, sem desfazer remoção. |
| 4. Consistência e padrões | 3 | Visual coeso (laranja Shopee-like), mas dois idiomas, dois estilos de botão de ação e ícones duplicados header/bottom nav. |
| 5. Prevenção de erros | 2 | Endereço falso pré-preenchido, totais incoerentes, CEP sem máscara, cupom marcado e inválido. |
| 6. Reconhecimento em vez de memória | 2 | Placeholders no lugar de labels em quase todos os formulários. |
| 7. Flexibilidade e eficiência | 3 | "Comprar" em 2 toques é bom; falta autopreenchimento, sugestões de busca, filtros, moto salva. |
| 8. Estética e design minimalista | 3 | Limpa e legível, porém contraste fraco e densidade de marketplace; páginas vazias com muito branco. |
| 9. Ajudar a reconhecer, diagnosticar e corrigir erros | 2 | Mensagens genéricas, em inglês, longe do campo, sem saída. |
| 10. Ajuda e documentação | 1 | Todas as páginas de ajuda dão 404. |
Média ≈ 2,6.

---

## 12. O que não consegui medir e por quê
- **Painel do admin autenticado** (fora do escopo; sem credencial). Só a tela de login.
- **Performance Lighthouse (nota 0–100), INP e Core Web Vitals de PDP/login**: a ferramenta de Lighthouse do MCP não inclui o eixo performance; fiz só o trace da home (LCP/CLS). INP exige interação real.
- **Pagamento, confirmação, e-mail de pedido, comprovante Pix, rastreio, lista/detalhe de pedido real, salvar perfil e endereço**: proibido finalizar pedido/criar mais dados; a conta nova não tem pedidos. Os estados "com dados" dessas telas não foram vistos.
- **E-mail de redefinição de senha**: domínio fictício, nada para verificar.
- **Carrossel com banners cadastrados**: hoje cai no banner estático; só avaliei o fallback.
- **Toque real e leitor de tela (TalkBack/VoiceOver)**: emulação por Playwright (mouse), não aparelho real. As conclusões de acessibilidade vêm de DOM/teclado/Lighthouse.
- **Dark mode da loja**: a loja é `light only` por decisão do projeto.
- **Medusa admin**: o efeito de `admin.vite` e do CSS injetado sobre `<title>`/AvatarBox foi deduzido pelo código do bundler, não testado (exigiria alterar o projeto).
- Plausível causa (não verificada) do 400 do cupom: o código `CUPOMLOJA5` não existe como promoção no banco demo.

## 13. Ordem sugerida de ataque (custo × ganho)
1. Backend/checkout: consertar cupom/frete grátis/Pix para o total ser coerente e remover o endereço-padrão falso (impacto direto em conversão e confiança).
2. Criar as 4 páginas legais no admin e esconder links de marketplace do rodapé.
3. Tokens de cor (`--action #D43A00`, `--link #C2410C`, `--text-muted #5F5F5F`) + `text-base` e labels nos formulários + `autocomplete`.
4. Slider acessível (ou Turnstile) e erros traduzidos.
5. "Sair" e abas da conta no celular; CEP com autopreenchimento.
6. `next/image` + SVG no logo; `aria-label` nos ícones do header.
7. Admin: `ptBR.json` + favicon (mínima), depois widget de marca + CSS por `admin.vite`.

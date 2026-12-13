import path from 'path'
import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// O Medusa serve /static a partir de <baseDir>/static (nao configuravel) e, em
// producao, o cwd e .medusa/server. upload_dir tem que apontar para esse mesmo
// diretorio, e e nele que o volume persistente do Coolify precisa ser montado.
const FILE_UPLOAD_DIR = path.join(process.cwd(), "static")


// Identidade minima do painel (admin.vite): favicon da Vruumoto embutido
// (icon-32.png do storefront, 3 KB, data URI) e <title>. O dashboard do
// Medusa serve o index.html por este pipeline, entao nao precisa de arquivo
// estatico. O React do dashboard pode reescrever o title por pagina.
const ADMIN_FAVICON = "data:image/png;base64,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"
const ADMIN_TITLE = "Painel Vruumoto"

function vruumotoAdminHtml() {
  return {
    name: "vruumoto-admin-html",
    transformIndexHtml(html: string) {
      const titleTag = `<title>${ADMIN_TITLE}</title>`
      const semTitle = html.replace(/<title>[\s\S]*?<\/title>/i, "")
      return semTitle
        .replace(/<link[^>]*rel=["']icon["'][^>]*>\s*/gi, "")
        .replace(
          "</head>",
          `${titleTag}<link rel="icon" type="image/png" href="${ADMIN_FAVICON}" /></head>`
        )
    },
  }
}

module.exports = defineConfig({
  admin: {
    vite: () => ({
      plugins: [vruumotoAdminHtml()],
    }),
  },
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  modules: [
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              upload_dir: FILE_UPLOAD_DIR,
              private_upload_dir: FILE_UPLOAD_DIR,
              backend_url:
                process.env.FILE_BACKEND_URL || "http://localhost:9000/static",
            },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "./src/modules/pagarme-br",
            id: "pix_br",
            options: {
              apiKey: process.env.PAGARME_API_KEY,
              mode: process.env.PAGARME_MODE,
              method: "pix",
              pixDiscountPercent: Number(
                process.env.PAGARME_PIX_DISCOUNT_PERCENT || 10
              ),
            },
          },
          {
            resolve: "./src/modules/pagarme-br",
            id: "card_br",
            options: {
              apiKey: process.env.PAGARME_API_KEY,
              mode: process.env.PAGARME_MODE,
              method: "card",
            },
          },
          {
            resolve: "./src/modules/pagarme-br",
            id: "boleto_br",
            options: {
              apiKey: process.env.PAGARME_API_KEY,
              mode: process.env.PAGARME_MODE,
              method: "boleto",
            },
          },
          {
            resolve: "./src/modules/mercadopago-br",
            id: "pix_br",
            options: {
              accessToken: process.env.MP_ACCESS_TOKEN,
              publicKey: process.env.MP_PUBLIC_KEY,
              webhookSecret: process.env.MP_WEBHOOK_SECRET,
              mode: process.env.MP_MODE,
              method: "pix",
            },
          },
          {
            resolve: "./src/modules/mercadopago-br",
            id: "card_br",
            options: {
              accessToken: process.env.MP_ACCESS_TOKEN,
              publicKey: process.env.MP_PUBLIC_KEY,
              webhookSecret: process.env.MP_WEBHOOK_SECRET,
              mode: process.env.MP_MODE,
              method: "card",
            },
          },
          {
            resolve: "./src/modules/mercadopago-br",
            id: "boleto_br",
            options: {
              accessToken: process.env.MP_ACCESS_TOKEN,
              publicKey: process.env.MP_PUBLIC_KEY,
              webhookSecret: process.env.MP_WEBHOOK_SECRET,
              mode: process.env.MP_MODE,
              method: "boleto",
            },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "./src/modules/email-notifications",
            id: "email-notifications",
            options: {
              channels: ["email"],
              apiKey: process.env.RESEND_API_KEY,
              fromEmail: process.env.NOTIFICATION_FROM_EMAIL,
            },
          },
        ],
      },
    },
    {
      resolve: "./src/modules/franchise-hyperlocal",
    },
    {
      resolve: "./src/modules/institutional-pages",
    },
    {
      resolve: "./src/modules/product-reviews",
    },
    {
      resolve: "./src/modules/banners",
    },
    {
      resolve: "./src/modules/store-coins",
    },
    {
      resolve: "./src/modules/access-control",
    },
  ],
})

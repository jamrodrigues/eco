import { authenticate, configureStoreSearch, defineMiddlewares } from '@medusajs/framework/http'
import { hyperlocalContext } from './middlewares/hyperlocal-context'
import { accessControlGuard } from './middlewares/access-control'
import { cartChannelGuard } from './middlewares/cart-channel-guard'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ['GET', 'POST'],
      matcher: '/store/*',
      middlewares: [hyperlocalContext],
    },
    {
      method: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      matcher: '/admin/*',
      middlewares: [accessControlGuard],
    },
    {
      // Cliente nao pode mover o carrinho de canal de vendas.
      method: ['POST'],
      matcher: '/store/carts/:id',
      middlewares: [cartChannelGuard],
    },
    {
      method: ['POST'],
      matcher: '/store/carts/:id/link-customer',
      middlewares: [authenticate('customer', ['bearer'])],
    },
    {
      // Auth opcional: só Pix pode ser anônimo; moedas exigem dono logado
      // (checado na rota/workflow com req.auth_context.actor_id).
      method: ['POST'],
      matcher: '/store/carts/:id/br-discounts',
      middlewares: [authenticate('customer', ['bearer'], { allowUnauthenticated: true })],
    },
    {
      method: ['GET'],
      matcher: '/store/customers/me/coins',
      middlewares: [authenticate('customer', ['bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/customers/me/password',
      middlewares: [authenticate('customer', ['bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/products/:id/reviews',
      middlewares: [authenticate('customer', ['bearer'])],
    },
  ],
})

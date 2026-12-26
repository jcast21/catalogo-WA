import type { Catalogo, Negocio, NegocioEstado, Producto, Tasa } from '../features/catalogo/api'
import type { EstadoPedido, PedidoCreado } from '../features/pedido/api'

export const negocioDemo: Negocio = {
  id: '11111111-1111-1111-1111-111111111111',
  slug: 'demo',
  name: 'Bodega Demo',
  whatsapp_phone: '584141234567',
  telegram_chat_id: null,
  rate_source: 'oficial',
  rate_manual: null,
  theme_color: '#047857'
}

export const productosDemo: Producto[] = [
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000001',
    business_id: negocioDemo.id,
    category_id: 'aaaaaaaa-0000-0000-0000-0000000000c1',
    name: 'Harina PAN 1 kg',
    description: 'Harina de maíz precocida',
    price_usd: 1.5,
    image_path: null,
    unit: 'unidad',
    stock: 10,
    sort: 1
  },
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000002',
    business_id: negocioDemo.id,
    category_id: 'aaaaaaaa-0000-0000-0000-0000000000c2',
    name: 'Queso blanco 500 g',
    description: null,
    price_usd: 4.5,
    image_path: null,
    unit: 'unidad',
    stock: null,
    sort: 2
  },
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000003',
    business_id: negocioDemo.id,
    category_id: null,
    name: 'Producto suelto',
    description: null,
    price_usd: 2,
    image_path: null,
    unit: 'unidad',
    stock: 0,
    sort: 3
  }
]

export const catalogoDemo: Catalogo = {
  categorias: [
    { id: 'aaaaaaaa-0000-0000-0000-0000000000c1', name: 'Despensa', sort: 1 },
    { id: 'aaaaaaaa-0000-0000-0000-0000000000c2', name: 'Lácteos', sort: 2 }
  ],
  productos: productosDemo
}

export const tasaDemo: Tasa = {
  value: 100,
  source: 'oficial',
  fetchedAt: '2026-12-25T14:00:00Z',
  stale: false
}

export const estadoDemo: NegocioEstado = {
  negocio: negocioDemo,
  catalogo: catalogoDemo,
  tasa: tasaDemo
}

export const pedidoCreadoDemo: PedidoCreado = {
  code: 'BODE-ABC234',
  total_usd: 3,
  total_bs: 300,
  rate_value: 100,
  rate_source: 'oficial',
  rate_fetched_at: '2026-12-25T14:00:00Z',
  rate_stale: false,
  whatsapp_url:
    'https://wa.me/584141234567?text=' +
    encodeURIComponent('Pedido BODE-ABC234 — Bodega Demo\n2 x Harina PAN 1 kg — $3.00\nTotal: $3.00  |  Bs 300.00')
}

export const estadoPedidoDemo: EstadoPedido = {
  code: 'BODE-ABC234',
  status: 'nuevo',
  total_usd: 3,
  total_bs: 300,
  rate_value: 100,
  rate_source: 'oficial',
  rate_fetched_at: '2026-12-25T14:00:00Z',
  created_at: '2026-12-25T14:05:00Z'
}

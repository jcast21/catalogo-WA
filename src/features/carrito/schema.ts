import { z } from 'zod'

// Mismo patrón que valida el servidor en create_order (acepta cualquier UUID hex, no solo v4).
const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

export const itemCarritoSchema = z.object({
  productId: z.string().regex(uuidRegex),
  qty: z.number().int().min(1).max(99),
  name: z.string().min(1),
  priceUsd: z.number().positive()
})

export type ItemCarrito = z.infer<typeof itemCarritoSchema>

export const telefonoVe = /^(04(12|14|16|24|26)[0-9]{7}|584(12|14|16|24|26)[0-9]{7})$/

export const checkoutSchema = z
  .object({
    customer_name: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(80, 'El nombre no puede pasar de 80 caracteres'),
    customer_phone: z
      .string()
      .trim()
      .regex(telefonoVe, 'Teléfono VE inválido (ej: 04141234567 o 584141234567)'),
    delivery_type: z.enum(['pickup', 'delivery']),
    address: z.string().trim().max(200, 'La dirección no puede pasar de 200 caracteres').optional(),
    customer_note: z.string().trim().max(300, 'La nota no puede pasar de 300 caracteres').optional(),
    items: z
      .array(z.object({ product_id: z.string().regex(uuidRegex), qty: z.number().int().min(1).max(99) }))
      .min(1, 'El carrito está vacío')
      .max(30, 'El pedido no puede tener más de 30 items')
  })
  .superRefine((val, ctx) => {
    if (val.delivery_type === 'delivery' && !val.address) {
      ctx.addIssue({ code: 'custom', path: ['address'], message: 'La dirección es obligatoria para delivery' })
    }
  })

export type Checkout = z.infer<typeof checkoutSchema>

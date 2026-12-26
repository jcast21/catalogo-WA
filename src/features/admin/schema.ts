import { z } from 'zod'

export const loginSchema = z.object({
  email: z.email('Correo inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres')
})

export const productoSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120, 'Máximo 120 caracteres'),
  description: z.string().trim().max(500, 'Máximo 500 caracteres'),
  price_usd: z.coerce.number().positive('El precio debe ser mayor que 0'),
  category_id: z.string().trim(),
  unit: z.string().trim().min(1, 'La unidad es obligatoria'),
  stock: z.string().trim(),
  is_active: z.boolean(),
  sort: z.coerce.number().int('Debe ser entero').min(0, 'Debe ser >= 0')
})

export const categoriaSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80, 'Máximo 80 caracteres'),
  sort: z.coerce.number().int('Debe ser entero').min(0, 'Debe ser >= 0')
})

export const ajustesSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
    whatsapp_phone: z
      .string()
      .trim()
      .regex(/^58[0-9]{10}$/, 'Formato inválido: use 58 + 10 dígitos (ej: 584141234567)'),
    telegram_chat_id: z.string().trim(),
    theme_color: z.string().trim(),
    rate_source: z.enum(['oficial', 'paralelo', 'manual']),
    rate_manual: z.string().trim()
  })
  .superRefine((val, ctx) => {
    if (val.rate_source === 'manual') {
      const n = Number(val.rate_manual)
      if (!val.rate_manual || Number.isNaN(n) || n <= 0) {
        ctx.addIssue({ code: 'custom', path: ['rate_manual'], message: 'La tasa manual debe ser un número mayor que 0' })
      }
    }
  })

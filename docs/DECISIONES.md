# DECISIONES — catalogo-ve

Registro de decisiones ratificadas por el supervisor externo (ChatGPT) y comunicadas por Jimmy.
Ratificación: 2026-12-25, tras el cierre de F2. Estado: todas ratificadas.

## D-01 · Política de stock: A′ — validar sin descontar ni reservar

- `create_order` valida el stock del producto: `NULL` = sin validar; `0` = excepción
  `agotado: {producto}`; `N>0` = excepción `solo quedan N de {producto}` si `qty > N`.
- **PROHIBIDO**: descontar, reservar o reponer stock en cancelación. La opción B
  (descuento transaccional) queda al backlog post-MVP.
- Limitación conocida y aceptada: **carrera por la última unidad** (dos pedidos simultáneos
  pueden exceder el stock real). El dueño confirma disponibilidad por WhatsApp/panel.
  Documentada en `README.md` y `CHECKLIST.md`.
- Cliente: re-chequeo de stock al entrar al carrito con el catálogo vigente; aviso por
  producto y botón de envío bloqueado mientras haya problemas.
- **Nota para F5**: pedido del outbox rechazado por stock al reconectar → estado `error`
  en el outbox, **sin perder el carrito**.
- Implementación: 1 condición en la RPC, error con nombre del producto para el mapeo por
  producto, 3 tests RPC nuevos + 2 tests de cliente. No existía test que afirmara lo
  contrario (verificado por grep en `supabase/tests` y `src/test`); se añadieron 3 nuevos.
- **Addendum (2026-12-25, decisión "0004" del supervisor vía Jimmy)**: la condición de
  stock se extrajo a la migración `20261225000004_stock.sql` (create or replace de
  `create_order`); `…0003_rpcs.sql` quedó restaurada a su versión F1 original. Cadena
  final: 0001 esquema · 0002 RLS · 0003 RPCs · 0004 stock (D-01) · 0005 storage (F3).

## D-02 · Motor de tests: C (híbrido) aprobada

- **PGlite queda como motor permanente** de las suites RLS/RPC, pineado exacto a `0.6.4`
  (sin caret en `package.json`).
- El stub de auth (`auth.users` / `auth.uid()`) vive **solo en tests**
  (`supabase/tests/helpers/db.ts`); prohibido llevarlo a las migraciones.
- **Smoke real obligatorio en cada gate de fase** contra el proyecto Supabase Free:
  `node scripts/smoke-real.mjs`, 6 aserciones que incluyen la forma real de los JSON y los
  códigos de error de PostgREST (P0001).
- **F3 se prueba contra GoTrue y Storage reales** (sin stubs de auth en esa fase).

## D-03 · Setup del proyecto real: ahora

- Jimmy crea el proyecto Supabase Free y carga `.env` (URL + anon key; nunca en el chat).
- Script de smoke preparado con slug `smoke-test`, con setup y limpieza:
  `scripts/smoke-setup.sql` y `scripts/smoke-limpieza.sql` (SQL Editor).
  La limpieza va por SQL Editor porque anon no puede borrar y `service_role` está
  prohibido fuera de Edge Functions (QWEN.md, regla 7).
- El smoke se corre **únicamente tras el "listo" de Jimmy**.

## D-04 · Hardening de F1: aprobado

- Verificado y reportado en `docs/reportes/REPORTE-ENMIENDA-D01-D04.md`:
  grants de anon sobre `orders` (sin políticas INSERT/DELETE → RLS niega),
  `search_path` fijado y EXECUTE explícito en las RPCs, y normalización de teléfono
  a formato 58 **antes** del anti-spam.

## D-05 · Imagen del producto en el catálogo público: aprobada

- Jimmy respondió "sí" (2026-12-25) a la extensión menor de F2: el catálogo público
  muestra la imagen del producto cuando existe (`image_path`), para que el CRUD de
  imágenes de F3 sea visible. Aprobada; sin cambios adicionales.

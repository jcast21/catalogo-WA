-- F1 · RPCs obligatorias de PROYECTO.md: create_order y get_order_status.
-- SECURITY DEFINER: los precios y totales se calculan SIEMPRE aquí; el cliente nunca envía precios.
-- Idempotente: create or replace.

-- encodeURIComponent equivalente en SQL (unreserved = A-Z a-z 0-9 - _ . ~, resto %XX en UTF-8).
create or replace function public.url_encode(t text)
returns text
language plpgsql
immutable
strict
set search_path = public
as $$
declare
  resultado text := '';
  permitidos constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.~';
  c text;
  b bytea;
  j int;
begin
  for i in 1..char_length(t) loop
    c := substring(t from i for 1);
    if position(c in permitidos) > 0 then
      resultado := resultado || c;
    else
      b := convert_to(c, 'UTF8');
      for j in 1..length(b) loop
        resultado := resultado || '%' || upper(lpad(to_hex(get_byte(b, j - 1)), 2, '0'));
      end loop;
    end if;
  end loop;
  return resultado;
end;
$$;

create or replace function public.create_order(p_slug text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_negocio public.businesses%rowtype;
  v_nombre text;
  v_telefono text;
  v_nota text;
  v_entrega text;
  v_direccion text;
  v_items jsonb;
  v_item jsonb;
  v_producto public.products%rowtype;
  v_cantidad int;
  v_subtotal numeric(10,2);
  v_total_usd numeric(10,2) := 0;
  v_tasa numeric(14,4);
  v_tasa_fuente text;
  v_tasa_fecha timestamptz;
  v_tasa_vieja boolean := false;
  v_total_bs numeric(14,2);
  v_pedido_id uuid;
  v_prefijo text;
  v_sufijo text;
  v_code text;
  v_intentos int := 0;
  v_lineas text := '';
  v_mensaje text;
  v_alfabeto constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
begin
  -- 1. Negocio activo por slug.
  select * into v_negocio from public.businesses
    where slug = p_slug and is_active = true;
  if not found then
    raise exception 'negocio no encontrado o inactivo';
  end if;

  -- 2. Validación del payload con checks SQL.
  v_nombre := btrim(coalesce(p_payload->>'customer_name', ''));
  v_telefono := btrim(coalesce(p_payload->>'customer_phone', ''));
  v_nota := nullif(btrim(coalesce(p_payload->>'customer_note', '')), '');
  v_entrega := coalesce(p_payload->>'delivery_type', '');
  v_direccion := nullif(btrim(coalesce(p_payload->>'address', '')), '');
  v_items := p_payload->'items';

  if char_length(v_nombre) < 2 or char_length(v_nombre) > 80 then
    raise exception 'nombre inválido: debe tener entre 2 y 80 caracteres';
  end if;
  if v_telefono !~ '^(04(12|14|16|24|26)[0-9]{7}|584(12|14|16|24|26)[0-9]{7})$' then
    raise exception 'teléfono inválido: use formato VE (04141234567 o 584141234567)';
  end if;
  if v_entrega not in ('pickup', 'delivery') then
    raise exception 'tipo de entrega inválido';
  end if;
  if v_entrega = 'delivery' and v_direccion is null then
    raise exception 'la dirección es obligatoria para delivery';
  end if;
  if v_items is null or jsonb_typeof(v_items) <> 'array' then
    raise exception 'items debe ser un arreglo';
  end if;
  if jsonb_array_length(v_items) < 1 or jsonb_array_length(v_items) > 30 then
    raise exception 'el pedido debe tener entre 1 y 30 items';
  end if;

  -- Normalizar teléfono a formato 58 para el anti-spam y el almacenamiento.
  if v_telefono like '0%' then
    v_telefono := '58' || substr(v_telefono, 2);
  end if;
  if v_entrega <> 'delivery' then
    v_direccion := null;
  end if;

  -- 3. Anti-spam: máximo 5 pedidos por teléfono+negocio en 60 minutos.
  if (select count(*) from public.orders o
      where o.business_id = v_negocio.id
        and o.customer_phone = v_telefono
        and o.created_at > now() - interval '60 minutes') >= 5 then
    raise exception 'demasiados pedidos recientes: espere unos minutos';
  end if;

  -- 4. Recalcular precios desde products. Cualquier precio del cliente se ignora.
  for v_item in select * from jsonb_array_elements(v_items) loop
    if coalesce(v_item->>'product_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'producto inválido en el pedido';
    end if;
    if coalesce(v_item->>'qty', '') !~ '^[0-9]{1,3}$' then
      raise exception 'cantidad inválida: debe ser un entero entre 1 y 99';
    end if;
    v_cantidad := (v_item->>'qty')::int;
    if v_cantidad < 1 or v_cantidad > 99 then
      raise exception 'cantidad inválida: debe estar entre 1 y 99';
    end if;
    select * into v_producto from public.products p
      where p.id = (v_item->>'product_id')::uuid
        and p.business_id = v_negocio.id
        and p.is_active = true;
    if not found then
      raise exception 'producto no disponible';
    end if;
    v_total_usd := v_total_usd + round(v_producto.price_usd * v_cantidad, 2);
  end loop;

  -- 5. Tasa: manual del negocio o la última de rates para la fuente elegida.
  if v_negocio.rate_source = 'manual' then
    if v_negocio.rate_manual is null or v_negocio.rate_manual <= 0 then
      raise exception 'tasa manual no configurada';
    end if;
    v_tasa := v_negocio.rate_manual;
    v_tasa_fuente := 'manual';
    v_tasa_fecha := now();
  else
    select r.value, r.fetched_at into v_tasa, v_tasa_fecha
      from public.rates r
      where r.source = v_negocio.rate_source
      order by r.fetched_at desc
      limit 1;
    if not found then
      raise exception 'no hay tasa disponible para la fuente elegida';
    end if;
    v_tasa_fuente := v_negocio.rate_source;
    v_tasa_vieja := v_tasa_fecha < now() - interval '24 hours';
  end if;

  v_total_bs := round(v_total_usd * v_tasa, 2);

  -- 6. Código único: prefijo del slug + 6 caracteres base32 (reintenta si colisiona).
  v_prefijo := upper(left(v_negocio.slug, 4));
  loop
    v_sufijo := '';
    for i in 1..6 loop
      v_sufijo := v_sufijo || substr(v_alfabeto, 1 + floor(random() * 32)::int, 1);
    end loop;
    v_code := v_prefijo || '-' || v_sufijo;
    exit when not exists (select 1 from public.orders where code = v_code);
    v_intentos := v_intentos + 1;
    if v_intentos >= 5 then
      raise exception 'no se pudo generar un código único';
    end if;
  end loop;

  -- 7. Pedido + items en la transacción de la función. La tasa queda CONGELADA.
  v_pedido_id := gen_random_uuid();
  insert into public.orders (
    id, business_id, code, customer_name, customer_phone, customer_note,
    delivery_type, address, total_usd, rate_value, rate_source, rate_fetched_at, total_bs
  ) values (
    v_pedido_id, v_negocio.id, v_code, v_nombre, v_telefono, v_nota,
    v_entrega, v_direccion, v_total_usd, v_tasa, v_tasa_fuente, v_tasa_fecha, v_total_bs
  );

  for v_item in select * from jsonb_array_elements(v_items) loop
    v_cantidad := (v_item->>'qty')::int;
    select * into v_producto from public.products p
      where p.id = (v_item->>'product_id')::uuid
        and p.business_id = v_negocio.id
        and p.is_active = true;
    if not found then
      raise exception 'producto no disponible';
    end if;
    v_subtotal := round(v_producto.price_usd * v_cantidad, 2);
    insert into public.order_items (order_id, product_id, name_snapshot, price_usd_snapshot, qty, subtotal_usd)
      values (v_pedido_id, v_producto.id, v_producto.name, v_producto.price_usd, v_cantidad, v_subtotal);
    v_lineas := v_lineas || v_cantidad || ' x ' || v_producto.name || ' — $'
      || to_char(v_subtotal, 'FM999999990.00') || E'\n';
  end loop;

  -- 8. Mensaje de WhatsApp con el formato exacto de PROYECTO.md, encodeado en el servidor.
  v_mensaje := 'Pedido ' || v_code || ' — ' || v_negocio.name || E'\n'
    || v_lineas
    || 'Total: $' || to_char(v_total_usd, 'FM999999990.00')
    || '  |  Bs ' || to_char(v_total_bs, 'FM9999999999990.00') || E'\n'
    || 'Tasa: ' || v_tasa_fuente || ' Bs ' || rtrim(to_char(v_tasa, 'FM9999999999990.9999'), '.')
    || ' (' || to_char(v_tasa_fecha at time zone 'America/Caracas', 'DD/MM/YYYY HH24:MI') || ')' || E'\n'
    || 'Entrega: ' || v_entrega
    || case when v_entrega = 'delivery' then ' ' || v_direccion else '' end || E'\n'
    || 'Nombre: ' || v_nombre || ' · Tel: ' || v_telefono
    || case when v_nota is not null then E'\n' || 'Nota: ' || v_nota else '' end;

  return jsonb_build_object(
    'code', v_code,
    'total_usd', v_total_usd,
    'total_bs', v_total_bs,
    'rate_value', v_tasa,
    'rate_source', v_tasa_fuente,
    'rate_fetched_at', v_tasa_fecha,
    'rate_stale', v_tasa_vieja,
    'whatsapp_url', 'https://wa.me/' || v_negocio.whatsapp_phone || '?text=' || public.url_encode(v_mensaje)
  );
end;
$$;

-- Estado del pedido: solo con code + últimos 4 del teléfono. Sin datos de otros clientes.
create or replace function public.get_order_status(p_code text, p_phone_last4 text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pedido public.orders%rowtype;
begin
  if coalesce(p_phone_last4, '') !~ '^[0-9]{4}$' then
    raise exception 'pedido no encontrado';
  end if;
  select * into v_pedido from public.orders where code = p_code;
  if not found or right(v_pedido.customer_phone, 4) <> p_phone_last4 then
    raise exception 'pedido no encontrado';
  end if;
  return jsonb_build_object(
    'code', v_pedido.code,
    'status', v_pedido.status,
    'total_usd', v_pedido.total_usd,
    'total_bs', v_pedido.total_bs,
    'rate_value', v_pedido.rate_value,
    'rate_source', v_pedido.rate_source,
    'rate_fetched_at', v_pedido.rate_fetched_at,
    'created_at', v_pedido.created_at
  );
end;
$$;

revoke execute on function public.create_order(text, jsonb) from public;
revoke execute on function public.get_order_status(text, text) from public;
revoke execute on function public.url_encode(text) from public;

grant execute on function public.create_order(text, jsonb) to anon, authenticated, service_role;
grant execute on function public.get_order_status(text, text) to anon, authenticated, service_role;
grant execute on function public.url_encode(text) to authenticated, service_role;

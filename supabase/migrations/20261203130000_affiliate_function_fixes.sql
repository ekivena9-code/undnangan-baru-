-- Perbaikan fungsi pasca-migrasi affiliate.
--
-- 1) `create_affiliate_checkout_order` dan `create_checkout_order` memakai
--    subquery `template_name` yang ambigu dengan parameter OUT bernama sama
--    ketika checkout diulang dengan `checkout_key` yang sama.
-- 2) `admin_affiliate_finance` memakai kolom `affiliate_id` yang ambigu dengan
--    parameter OUT di dalam subquery rekap komisi.

create or replace function public.create_checkout_order(
  p_template_id bigint,
  p_customer_name text,
  p_email text,
  p_phone text,
  p_checkout_key uuid
)
returns table (
  order_id text,
  checkout_token text,
  customer_name text,
  email text,
  phone text,
  template_name text,
  total bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template public.pages;
  v_order public.orders;
  v_existing_name text;
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := btrim(coalesce(p_phone, ''));
begin
  if p_checkout_key is null then
    raise exception 'Checkout key tidak valid.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 100 then
    raise exception 'Nama harus 2-100 karakter.' using errcode = '22023';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Email tidak valid.' using errcode = '22023';
  end if;
  if char_length(v_phone) not between 8 and 30 then
    raise exception 'Nomor WhatsApp tidak valid.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where checkout_key = p_checkout_key;
  if found then
    select coalesce(p.template_name, p.label, '') into v_existing_name
    from public.pages p
    where p.id = v_order.template_id;
    return query
      select v_order.id, v_order.checkout_token, v_order.customer_name, v_order.email, v_order.phone,
             coalesce(v_existing_name, ''), v_order.total;
    return;
  end if;

  select * into v_template
  from public.pages
  where id = p_template_id and kind = 'template' and status = 'published';
  if not found or coalesce(v_template.price, 0) <= 0 then
    raise exception 'Template tidak tersedia untuk checkout.' using errcode = '22023';
  end if;

  insert into public.orders (
    id, checkout_key, checkout_token, customer_name, email, phone, template_id, package_name,
    status, payment_status, payment_provider, total, paid, date, notes
  ) values (
    'ORD-' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 12)),
    p_checkout_key,
    md5(clock_timestamp()::text || random()::text || p_checkout_key::text),
    v_name, v_email, v_phone, v_template.id, coalesce(v_template.template_name, v_template.label),
    'pending', 'unpaid', 'manual_transfer', v_template.price, 0, current_date, 'Checkout mandiri'
  ) returning * into v_order;

  return query select v_order.id, v_order.checkout_token, v_order.customer_name, v_order.email, v_order.phone,
    coalesce(v_template.template_name, v_template.label), v_order.total;
end;
$$;

revoke all on function public.create_checkout_order(bigint, text, text, text, uuid) from public;
grant execute on function public.create_checkout_order(bigint, text, text, text, uuid) to anon, authenticated;

create or replace function public.create_affiliate_checkout_order(
  p_affiliate_slug text,
  p_template_id bigint,
  p_customer_name text,
  p_email text,
  p_phone text,
  p_checkout_key uuid
)
returns table (
  order_id text,
  checkout_token text,
  customer_name text,
  email text,
  phone text,
  template_name text,
  total bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_affiliate public.affiliates;
  v_template_id bigint;
  v_template_name text;
  v_base bigint;
  v_selling bigint;
  v_order public.orders;
  v_existing_name text;
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := btrim(coalesce(p_phone, ''));
begin
  if p_checkout_key is null then
    raise exception 'Checkout key tidak valid.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 100 then
    raise exception 'Nama harus 2-100 karakter.' using errcode = '22023';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Email tidak valid.' using errcode = '22023';
  end if;
  if char_length(v_phone) not between 8 and 30 then
    raise exception 'Nomor WhatsApp tidak valid.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where checkout_key = p_checkout_key;
  if found then
    select coalesce(p.template_name, p.label, '') into v_existing_name
    from public.pages p
    where p.id = v_order.template_id;
    return query
      select v_order.id, v_order.checkout_token, v_order.customer_name, v_order.email, v_order.phone,
             coalesce(v_existing_name, ''), v_order.total;
    return;
  end if;

  select * into v_affiliate
  from public.affiliates
  where slug = lower(btrim(coalesce(p_affiliate_slug, ''))) and status = 'active';
  if not found then
    raise exception 'Toko affiliate tidak tersedia.' using errcode = '22023';
  end if;

  select p.id, coalesce(p.template_name, p.label), tbp.base_price, atp.selling_price
  into v_template_id, v_template_name, v_base, v_selling
  from public.pages p
  join public.template_base_prices tbp on tbp.template_page_id = p.id
  join public.affiliate_template_prices atp
    on atp.template_page_id = p.id and atp.affiliate_id = v_affiliate.id and atp.status = 'active'
  where p.id = p_template_id and p.kind = 'template' and p.status = 'published';
  if not found or coalesce(v_selling, 0) <= 0 or coalesce(v_base, 0) <= 0 then
    raise exception 'Template tidak dijual oleh toko ini.' using errcode = '22023';
  end if;
  if v_selling < v_base then
    raise exception 'Harga jual affiliate di bawah harga dasar.' using errcode = '22023';
  end if;

  insert into public.orders (
    id, checkout_key, checkout_token, customer_name, email, phone, template_id, package_name,
    status, payment_status, payment_provider, total, paid, date, notes,
    affiliate_id, selling_price, base_price, affiliate_margin, payment_target
  ) values (
    'ORD-' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 12)),
    p_checkout_key,
    md5(clock_timestamp()::text || random()::text || p_checkout_key::text),
    v_name, v_email, v_phone, v_template_id, v_template_name,
    'pending', 'unpaid', 'manual_transfer', v_selling, 0, current_date,
    'Checkout affiliate ' || v_affiliate.slug,
    v_affiliate.id, v_selling, v_base, v_selling - v_base, 'affiliate'
  ) returning * into v_order;

  return query
    select v_order.id, v_order.checkout_token, v_order.customer_name, v_order.email, v_order.phone,
           v_template_name, v_order.total;
end;
$$;

revoke all on function public.create_affiliate_checkout_order(text, bigint, text, text, text, uuid) from public;
grant execute on function public.create_affiliate_checkout_order(text, bigint, text, text, text, uuid) to anon, authenticated;

create or replace function public.admin_affiliate_finance()
returns table (
  affiliate_id bigint,
  name text,
  slug text,
  status text,
  wa_number text,
  order_count bigint,
  gross bigint,
  commission_due bigint,
  commission_paid bigint,
  margin bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh melihat rekap affiliate.' using errcode = '42501';
  end if;

  return query
    select a.id, a.name, a.slug, a.status, a.wa_number,
           coalesce(c.order_count, 0),
           coalesce(c.gross, 0),
           coalesce(c.due, 0),
           coalesce(c.paid, 0),
           coalesce(c.margin, 0)
    from public.affiliates a
    left join (
      select comm.affiliate_id,
             count(*) filter (where comm.status <> 'void') as order_count,
             sum(comm.selling_amount) filter (where comm.status <> 'void')::bigint as gross,
             sum(comm.base_amount) filter (where comm.status in ('due', 'invoiced'))::bigint as due,
             sum(comm.base_amount) filter (where comm.status = 'paid')::bigint as paid,
             sum(comm.margin_amount) filter (where comm.status <> 'void')::bigint as margin
      from public.affiliate_commissions comm
      group by comm.affiliate_id
    ) c on c.affiliate_id = a.id
    order by a.name;
end;
$$;

revoke all on function public.admin_affiliate_finance() from public;
grant execute on function public.admin_affiliate_finance() to authenticated;

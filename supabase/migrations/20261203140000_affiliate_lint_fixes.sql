-- Perbaikan lanjutan pasca-migrasi affiliate.
--
-- 1) `admin_affiliate_finance` mengembalikan `numeric` dari SUM, sedangkan
--    tipe OUT-nya `bigint`. Cast eksplisit diperlukan agar fungsi bisa
--    dieksekusi (dan lolos lint).
-- 2) `replace_site_data` menyimpan pemilik halaman affiliate di tabel temp
--    yang tidak dikenali pemeriksa statis. Diganti dengan variabel jsonb agar
--    aman sekaligus menghilangkan error lint.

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

create or replace function public.replace_site_data(payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_page_owner jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menyimpan data dashboard.'
      using errcode = '42501';
  end if;

  drop table if exists pg_temp._guestbook_backup;
  create temp table _guestbook_backup on commit drop as
    select id, page_id, name, message, attendance, created_at
    from public.guestbook_entries;

  drop table if exists pg_temp._guest_checkin_backup;
  create temp table _guest_checkin_backup on commit drop as
    select entry_id, token, identity_category, phone, checked_in_at, checkin_method, checkin_note, created_at
    from public.guest_checkins;

  drop table if exists pg_temp._checkout_backup;
  create temp table _checkout_backup on commit drop as
    select id, checkout_key, checkout_token, payment_status, payment_provider, payment_reference,
           payment_url, payment_expires_at, invitation_id, auth_user_id, activated_at,
           proof_path, proof_uploaded_at, affiliate_id, selling_price, base_price,
           affiliate_margin, fulfilled_by, payment_target
    from public.orders;

  drop table if exists pg_temp._commission_backup;
  create temp table _commission_backup on commit drop as
    select id, affiliate_id, order_id, base_amount, selling_amount, margin_amount, status,
           due_at, paid_at, proof_path, note, last_reminded_at, reminder_count, created_at, updated_at
    from public.affiliate_commissions;

  drop table if exists pg_temp._base_price_backup;
  create temp table _base_price_backup on commit drop as
    select template_page_id, base_price, updated_at from public.template_base_prices;

  drop table if exists pg_temp._affiliate_price_backup;
  create temp table _affiliate_price_backup on commit drop as
    select affiliate_id, template_page_id, selling_price, status, created_at, updated_at
    from public.affiliate_template_prices;

  select coalesce(jsonb_object_agg(id::text, owner_affiliate_id), '{}'::jsonb)
  into v_page_owner
  from public.pages
  where owner_affiliate_id is not null;

  delete from public.footer_links where true;
  delete from public.footer_columns where true;
  delete from public.navigation where true;
  -- Hanya pesanan yang diminta dihapus admin; sisanya (mis. hasil checkout)
  -- dibiarkan hidup dan diperbarui lewat upsert di bawah.
  delete from public.orders
  where id = any (
    select jsonb_array_elements_text(coalesce(payload->'deletedOrderIds', '[]'::jsonb))
  );
  delete from public.customers where true;
  delete from public.users where true;
  delete from public.media where true;
  delete from public.site_settings where true;
  delete from public.pages where true;
  delete from public.categories where true;

  insert into public.categories
  select * from jsonb_populate_recordset(null::public.categories, coalesce(payload->'categories', '[]'::jsonb));

  insert into public.pages
  select * from jsonb_populate_recordset(null::public.pages, coalesce(payload->'pages', '[]'::jsonb));

  update public.pages p
  set owner_affiliate_id = (v_page_owner->>p.id::text)::bigint
  where v_page_owner ? p.id::text;

  insert into public.template_base_prices (template_page_id, base_price, updated_at)
  select b.template_page_id, b.base_price, b.updated_at
  from pg_temp._base_price_backup b
  where exists (select 1 from public.pages p where p.id = b.template_page_id);

  insert into public.affiliate_template_prices (
    affiliate_id, template_page_id, selling_price, status, created_at, updated_at
  )
  select b.affiliate_id, b.template_page_id, b.selling_price, b.status, b.created_at, b.updated_at
  from pg_temp._affiliate_price_backup b
  where exists (select 1 from public.pages p where p.id = b.template_page_id)
    and exists (select 1 from public.affiliates a where a.id = b.affiliate_id);

  insert into public.guestbook_entries (id, page_id, name, message, attendance, created_at)
  overriding system value
  select b.id, b.page_id, b.name, b.message, b.attendance, b.created_at
  from pg_temp._guestbook_backup b
  where exists (select 1 from public.pages p where p.id = b.page_id)
  order by b.id;

  insert into public.guest_checkins (
    entry_id, token, identity_category, phone, checked_in_at, checkin_method, checkin_note, created_at
  )
  select b.entry_id, b.token, b.identity_category, b.phone, b.checked_in_at,
         b.checkin_method, b.checkin_note, b.created_at
  from pg_temp._guest_checkin_backup b
  where exists (select 1 from public.guestbook_entries e where e.id = b.entry_id)
  order by b.entry_id;

  perform setval(
    pg_get_serial_sequence('public.guestbook_entries', 'id'),
    greatest(coalesce((select max(id) from public.guestbook_entries), 0), 1),
    true
  );

  insert into public.media
  select * from jsonb_populate_recordset(null::public.media, coalesce(payload->'media', '[]'::jsonb));

  insert into public.customers
  select * from jsonb_populate_recordset(null::public.customers, coalesce(payload->'customers', '[]'::jsonb));

  insert into public.users
  select * from jsonb_populate_recordset(null::public.users, coalesce(payload->'users', '[]'::jsonb));

  -- Upsert: perbarui kolom yang dikelola dashboard, pertahankan kolom lain
  -- (termasuk payment_status hasil checkout) pada baris yang sudah ada.
  insert into public.orders (
    id, customer_name, email, phone, template_id, package_name, status, total,
    paid, paid_at, date, notes
  )
  select
    o.id, o.customer_name, o.email, o.phone, o.template_id, o.package_name, o.status, o.total,
    o.paid, o.paid_at, o.date, coalesce(o.notes, '')
  from jsonb_populate_recordset(null::public.orders, coalesce(payload->'orders', '[]'::jsonb)) o
  on conflict (id) do update set
    customer_name = excluded.customer_name,
    email = excluded.email,
    phone = excluded.phone,
    template_id = excluded.template_id,
    package_name = excluded.package_name,
    status = excluded.status,
    total = excluded.total,
    paid = excluded.paid,
    paid_at = excluded.paid_at,
    date = excluded.date,
    notes = excluded.notes;

  -- Pulihkan kolom checkout/pembayaran (tidak dikirim snapshot). Untuk pesanan
  -- yang tidak ada di snapshot, barisnya masih ada sehingga ikut dipulihkan.
  update public.orders o
  set checkout_key = b.checkout_key,
      checkout_token = b.checkout_token,
      payment_status = b.payment_status,
      payment_provider = b.payment_provider,
      payment_reference = b.payment_reference,
      payment_url = b.payment_url,
      payment_expires_at = b.payment_expires_at,
      invitation_id = b.invitation_id,
      auth_user_id = b.auth_user_id,
      activated_at = b.activated_at,
      proof_path = b.proof_path,
      proof_uploaded_at = b.proof_uploaded_at,
      affiliate_id = b.affiliate_id,
      selling_price = b.selling_price,
      base_price = b.base_price,
      affiliate_margin = b.affiliate_margin,
      fulfilled_by = b.fulfilled_by,
      payment_target = b.payment_target
  from pg_temp._checkout_backup b
  where o.id = b.id;

  -- Komisi tidak dikirim snapshot, tetapi ikut terhapus saat orders dihapus.
  -- Kembalikan hanya komisi yang pesanannya masih ada.
  insert into public.affiliate_commissions (
    id, affiliate_id, order_id, base_amount, selling_amount, margin_amount, status,
    due_at, paid_at, proof_path, note, last_reminded_at, reminder_count, created_at, updated_at
  )
  overriding system value
  select b.id, b.affiliate_id, b.order_id, b.base_amount, b.selling_amount, b.margin_amount, b.status,
         b.due_at, b.paid_at, b.proof_path, b.note, b.last_reminded_at, b.reminder_count, b.created_at, b.updated_at
  from pg_temp._commission_backup b
  where exists (select 1 from public.orders o where o.id = b.order_id)
    and exists (select 1 from public.affiliates a where a.id = b.affiliate_id)
  order by b.id
  on conflict do nothing;

  perform setval(
    pg_get_serial_sequence('public.affiliate_commissions', 'id'),
    greatest(coalesce((select max(id) from public.affiliate_commissions), 0), 1),
    true
  );

  insert into public.site_settings (
    id, site_name, tagline, description, logo, whatsapp, instagram, email, address,
    announcement, announcement_enabled, seo_title, seo_description, seo_keywords,
    footer_text, primary_color, accent_color,
    bank_name, bank_account_number, bank_account_holder, updated_at
  )
  select
    1, s.site_name, s.tagline, s.description, s.logo, s.whatsapp, s.instagram, s.email, s.address,
    s.announcement, coalesce(s.announcement_enabled, false), s.seo_title, s.seo_description, s.seo_keywords,
    s.footer_text, s.primary_color, s.accent_color,
    coalesce(s.bank_name, ''), coalesce(s.bank_account_number, ''), coalesce(s.bank_account_holder, ''),
    coalesce(s.updated_at, now())
  from jsonb_populate_record(null::public.site_settings, coalesce(payload->'settings', '{}'::jsonb)) s;

  insert into public.navigation
  select * from jsonb_populate_recordset(null::public.navigation, coalesce(payload->'navigation', '[]'::jsonb));

  insert into public.footer_columns
  select * from jsonb_populate_recordset(null::public.footer_columns, coalesce(payload->'footer', '[]'::jsonb));

  insert into public.footer_links (column_id, label, href, sort_order)
  select
    col->>'id',
    link->>'label',
    coalesce(link->>'href', ''),
    coalesce((link->>'sort_order')::int, 0)
  from jsonb_array_elements(coalesce(payload->'footer', '[]'::jsonb)) as col
  cross join lateral jsonb_array_elements(coalesce(col->'links', '[]'::jsonb)) as link;
end;
$$;

revoke all on function public.replace_site_data(jsonb) from public, anon;
grant execute on function public.replace_site_data(jsonb) to authenticated;

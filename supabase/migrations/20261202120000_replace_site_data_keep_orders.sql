-- Perbaikan kehilangan pesanan pada simpan snapshot dashboard.
--
-- `replace_site_data` menghapus SELURUH tabel `orders` lalu menulis ulang hanya
-- pesanan yang ada di snapshot klien. Pesanan yang dibuat lewat checkout publik
-- SETELAH dashboard admin terbuka tidak ada di snapshot itu, sehingga ikut
-- terhapus bersama file bukti transfernya (folder payment-proofs jadi yatim).
--
-- Perbaikan:
--  1) Hapus HANYA pesanan yang memang diminta dihapus dashboard, yaitu id di
--     `payload->'deletedOrderIds'`. Pesanan lain di luar snapshot dipertahankan.
--  2) Tulis pesanan snapshot lewat UPSERT (`on conflict (id) do update`) alih-
--     alih delete+insert, supaya kolom yang tidak dikirim snapshot tetap utuh.
-- Kolom checkout/pembayaran (token, bukti, status, aktivasi) tetap dipulihkan
-- dari cadangan seperti sebelumnya — kini juga mencakup pesanan yang tak ada di
-- snapshot, karena barisnya tidak lagi terhapus di awal.

create or replace function public.replace_site_data(payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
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
           proof_path, proof_uploaded_at
    from public.orders;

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
      proof_uploaded_at = b.proof_uploaded_at
  from pg_temp._checkout_backup b
  where o.id = b.id;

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

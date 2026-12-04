-- Perbaikan operasional admin:
-- 1) izinkan admin menghapus harga dasar template
-- 2) simpan banyak harga dasar sekaligus secara atomik
-- 3) izinkan admin memuat user auth untuk halaman Pengguna

create or replace function public.admin_delete_base_price(p_template_page_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menghapus harga dasar.' using errcode = '42501';
  end if;
  delete from public.template_base_prices where template_page_id = p_template_page_id;
end;
$$;

revoke all on function public.admin_delete_base_price(bigint) from public;
grant execute on function public.admin_delete_base_price(bigint) to authenticated;

create or replace function public.admin_set_base_prices(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_template_id bigint;
  v_base bigint;
  v_conflict integer;
  v_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh menentukan harga dasar.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'Format data harga dasar tidak valid.' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_template_id := (v_item ->> 'template_page_id')::bigint;
    v_base := (v_item ->> 'base_price')::bigint;
    if v_template_id is null or coalesce(v_base, 0) <= 0 then
      raise exception 'Harga dasar harus berupa angka bulat lebih dari 0.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.pages where id = v_template_id and kind = 'template') then
      raise exception 'Template % tidak ditemukan.', v_template_id using errcode = '23503';
    end if;
    select count(*) into v_conflict
    from public.affiliate_template_prices
    where template_page_id = v_template_id and selling_price < v_base;
    if v_conflict > 0 then
      raise exception 'Harga dasar template % melebihi harga jual % affiliate. Minta mereka menyesuaikan dulu.', v_template_id, v_conflict
        using errcode = '22023';
    end if;

    insert into public.template_base_prices (template_page_id, base_price, updated_at)
    values (v_template_id, v_base, now())
    on conflict (template_page_id) do update
    set base_price = excluded.base_price, updated_at = now();
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.admin_set_base_prices(jsonb) from public;
grant execute on function public.admin_set_base_prices(jsonb) to authenticated;

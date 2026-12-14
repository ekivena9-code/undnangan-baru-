-- Tampilkan nilai harga dasar affiliate pada katalog affiliate.
-- Sebelumnya RPC hanya mengirim flag base_price_set (harga dasar disembunyikan).
-- Kini affiliate juga menerima nilai base_price supaya tahu batas minimum harga jual.

drop function if exists public.affiliate_template_catalog();

create or replace function public.affiliate_template_catalog()
returns table (
  page_id bigint,
  slug text,
  name text,
  label text,
  description text,
  thumb text,
  category text,
  sort_order integer,
  base_price_set boolean,
  base_price bigint,
  selling_price bigint,
  price_status text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_affiliate() then
    raise exception 'Hanya affiliate yang boleh membuka katalog harga.' using errcode = '42501';
  end if;

  return query
    select p.id, p.slug, coalesce(p.template_name, p.label), p.label, p.description, p.thumb,
           p.category, p.sort_order, tbp.base_price is not null, tbp.base_price, atp.selling_price,
           coalesce(atp.status, 'inactive')
    from public.pages p
    left join public.template_base_prices tbp on tbp.template_page_id = p.id
    left join public.affiliate_template_prices atp
      on atp.template_page_id = p.id and atp.affiliate_id = public.current_affiliate_id()
    where p.kind = 'template' and p.status = 'published'
    order by p.sort_order;
end;
$$;

revoke all on function public.affiliate_template_catalog() from public;
grant execute on function public.affiliate_template_catalog() to authenticated;

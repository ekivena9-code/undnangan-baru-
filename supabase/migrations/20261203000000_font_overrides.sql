-- Override font per teks undangan.
--
-- Editor undangan kini bisa mengubah font tiap teks (id heading -> nilai CSS
-- font-family). Data disimpan di kolom `font_overrides` pada tabel `pages`,
-- berdampingan dengan `text_overrides` / `image_overrides`.

alter table public.pages
  add column if not exists font_overrides jsonb not null default '{}'::jsonb;

-- RPC simpan satu undangan harus ikut menyimpan font_overrides agar editor
-- pengantin (non-admin) bisa menyimpannya.
create or replace function public.update_invitation_page(target bigint, patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_editor_of(target) then
    raise exception 'Tidak punya akses ke undangan ini.' using errcode = '42501';
  end if;

  update public.pages set
    label = coalesce(patch ->> 'label', label),
    title = coalesce(patch ->> 'title', title),
    description = coalesce(patch ->> 'description', description),
    slug = coalesce(patch ->> 'slug', slug),
    route = coalesce(patch ->> 'route', route),
    status = coalesce(patch ->> 'status', status),
    hidden_section_ids = case
      when patch ? 'hidden_section_ids'
        then array(select jsonb_array_elements_text(patch -> 'hidden_section_ids'))
      else hidden_section_ids
    end,
    text_overrides = coalesce(patch -> 'text_overrides', text_overrides),
    font_overrides = coalesce(patch -> 'font_overrides', font_overrides),
    image_overrides = coalesce(patch -> 'image_overrides', image_overrides),
    link_overrides = coalesce(patch -> 'link_overrides', link_overrides),
    updated_at = now()
  where id = target;

  if not found then
    raise exception 'Undangan tidak ditemukan.' using errcode = '23503';
  end if;
end;
$$;

revoke all on function public.update_invitation_page(bigint, jsonb) from public;
grant execute on function public.update_invitation_page(bigint, jsonb) to authenticated;

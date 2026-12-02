-- Perbaikan `orders_invitation_id_fkey`: blok pemulihan checkout di dalam
-- `replace_site_data` menulis ulang `orders.invitation_id` dari potret yang
-- diambil SEBELUM halaman dihapus. Bila snapshot tidak lagi memuat halaman
-- tujuan (mis. undangan dihapus lewat dashboard sementara pesanan lama masih
-- menunjuk halaman itu), update tersebut melanggar:
--   insert or update on table "orders" violates foreign key constraint
--   "orders_invitation_id_fkey"
--
-- Jaga di level tabel: sebelum baris `orders` ditulis, kosongkan
-- `invitation_id` bila halaman tujuannya sudah tidak ada — sama seperti
-- semantik ON DELETE SET NULL pada foreign key-nya. Trigger ini menutup semua
-- jalur tulis, termasuk pemulihan di dalam replace_site_data.

create or replace function public.orders_drop_orphan_invitation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.invitation_id is not null
     and not exists (select 1 from public.pages p where p.id = new.invitation_id) then
    new.invitation_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_drop_orphan_invitation on public.orders;
create trigger orders_drop_orphan_invitation
  before insert or update on public.orders
  for each row
  execute function public.orders_drop_orphan_invitation();

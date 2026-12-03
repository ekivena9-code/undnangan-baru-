alter table public.media
	drop constraint if exists media_type_check;

alter table public.media
	add constraint media_type_check
	check (type in ('image', 'font', 'video', 'audio', 'document'));

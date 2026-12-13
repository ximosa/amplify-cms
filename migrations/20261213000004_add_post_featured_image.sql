alter table public.posts
  add column if not exists featured_image_id uuid
  references public.media_assets(id) on delete set null;

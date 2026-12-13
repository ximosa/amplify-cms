alter table public.posts
  add column if not exists dek text
  check (dek is null or length(trim(dek)) between 1 and 300);

create or replace function public.replace_post_categories(
  p_post_id bigint,
  p_category_ids bigint[]
) returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  delete from public.post_categories
  where post_id = p_post_id;

  insert into public.post_categories (post_id, category_id)
  select p_post_id, category_id
  from (
    select distinct unnest(coalesce(p_category_ids, '{}'::bigint[])) as category_id
  ) selected_categories;
end;
$$;

revoke all on function public.replace_post_categories(bigint, bigint[]) from public;
grant execute on function public.replace_post_categories(bigint, bigint[]) to authenticated;

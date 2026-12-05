-- Stage 3: likes that tidy up after themselves, and editing recipes.

-- -----------------------------------------------------------------------------
-- Unliking removes the "liked your recipe" notification, so tapping the heart
-- on and off never sends the author a pile of notifications.
-- -----------------------------------------------------------------------------

create function private.on_like_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications
  where type = 'recipe_liked' and actor_id = old.user_id and recipe_id = old.recipe_id;
  return old;
end;
$$;
create trigger likes_unnotify after delete on public.likes
  for each row execute function private.on_like_deleted();

-- -----------------------------------------------------------------------------
-- Edit a recipe: text fields plus the complete, ordered list of photos.
-- Photos missing from p_media are detached; new ones must be the author's own
-- uploads. Returns the storage paths that were detached, so the app can delete
-- the files. The same "title + some recipe" rule as publishing applies.
-- p_media: [{"path": "<your-user-id>/<file>", "kind": "handwritten" | "meal"}, ...]
-- -----------------------------------------------------------------------------

create function public.update_recipe(
  p_recipe uuid,
  p_title text,
  p_story text default null,
  p_body text default null,
  p_ingredients text default null,
  p_instructions text default null,
  p_prep_minutes int default null,
  p_cook_minutes int default null,
  p_servings text default null,
  p_notes text default null,
  p_category text default null,
  p_media jsonb default '[]'::jsonb
) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  item jsonb;
  v_pos int := 0;
  v_path text;
  v_kind public.media_kind;
  v_removed text[];
  has_text boolean;
  has_card boolean;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.recipes where id = p_recipe and author_id = me) then
    raise exception 'Recipe not found';
  end if;
  if coalesce(btrim(p_title), '') = '' then
    raise exception 'Please give your recipe a title';
  end if;
  if jsonb_typeof(coalesce(p_media, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid media';
  end if;
  if jsonb_array_length(coalesce(p_media, '[]'::jsonb)) > 20 then
    raise exception 'Too many photos';
  end if;
  has_text := coalesce(btrim(p_body), '') <> ''
           or coalesce(btrim(p_ingredients), '') <> ''
           or coalesce(btrim(p_instructions), '') <> '';
  has_card := exists (select 1 from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) e
                      where e ->> 'kind' = 'handwritten');
  if not has_text and not has_card then
    raise exception 'Please add the recipe itself — type it, or upload a photo of it';
  end if;

  -- Detach photos that are no longer listed.
  with gone as (
    delete from public.recipe_media m
    where m.recipe_id = p_recipe
      and m.storage_path not in (select e ->> 'path' from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) e)
    returning m.storage_path
  )
  select coalesce(array_agg(storage_path), '{}') into v_removed from gone;

  -- Keep, reorder, or attach.
  for item in select * from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) loop
    v_path := item ->> 'path';
    v_kind := (item ->> 'kind')::public.media_kind;
    if exists (select 1 from public.recipe_media where recipe_id = p_recipe and storage_path = v_path) then
      update public.recipe_media set position = v_pos, kind = v_kind
      where recipe_id = p_recipe and storage_path = v_path;
    else
      if v_path not like me::text || '/%'
         or not exists (select 1 from storage.objects o
                        where o.bucket_id = 'recipe-media' and o.name = v_path) then
        raise exception 'Image not found: %', v_path;
      end if;
      insert into public.recipe_media (recipe_id, kind, storage_path, position)
      values (p_recipe, v_kind, v_path, v_pos);
    end if;
    v_pos := v_pos + 1;
  end loop;

  update public.recipes set
    title = btrim(p_title),
    story = nullif(btrim(p_story), ''),
    body = nullif(btrim(p_body), ''),
    ingredients = nullif(btrim(p_ingredients), ''),
    instructions = nullif(btrim(p_instructions), ''),
    prep_minutes = p_prep_minutes,
    cook_minutes = p_cook_minutes,
    servings = nullif(btrim(p_servings), ''),
    notes = nullif(btrim(p_notes), ''),
    category = nullif(p_category, '')
  where id = p_recipe;

  return v_removed;
end;
$$;

revoke all on function public.update_recipe(uuid, text, text, text, text, text, int, int, text, text, text, jsonb)
  from public, anon;
grant execute on function public.update_recipe(uuid, text, text, text, text, text, int, int, text, text, text, jsonb)
  to authenticated;

-- =============================================================================
-- Kos — core schema, privacy rules and storage
--
-- Privacy model (enforced here, in the database, not in the app):
--   * Two people are "family" only if a row exists in public.connections.
--     Connections are mutual (one row per pair) and NOT transitive.
--   * A recipe is visible to its author and to the author's direct connections.
--   * Everything hanging off a recipe (photos, comments, likes, "I made this"
--     updates) is visible only to people who can see that recipe.
--   * Saved recipes, notifications and preferences are visible only to their owner.
--   * Removing a connection immediately revokes access in both directions.
--
-- Helper functions live in the `private` schema, which is NOT exposed through
-- the public API, so clients cannot probe them (e.g. "is X connected to Y?").
-- =============================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique
                 check (username ~ '^[a-z0-9_.]{3,30}$'),
  display_name text not null
                 check (char_length(btrim(display_name)) between 1 and 60),
  bio          text check (char_length(bio) <= 280),
  avatar_path  text check (avatar_path is null or avatar_path like id::text || '/%'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on column public.profiles.display_name is
  'The name family knows you by, e.g. "Aunty Celine" or "Gogo".';

-- One row per mutually accepted pair. user_a < user_b keeps it unique.
create table public.connections (
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index connections_user_b_idx on public.connections (user_b);

create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'cancelled');

create table public.invitations (
  id              uuid primary key default gen_random_uuid(),
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  recipient_id    uuid references public.profiles (id) on delete cascade,
  recipient_email text check (recipient_email is null or recipient_email = lower(recipient_email)),
  token           text unique,          -- set for shareable invitation links
  status          public.invitation_status not null default 'pending',
  created_at      timestamptz not null default now(),
  responded_at    timestamptz,
  expires_at      timestamptz,
  check (recipient_id is not null or token is not null),
  check (recipient_id is null or recipient_id <> sender_id)
);
create unique index invitations_one_pending_per_pair
  on public.invitations (least(sender_id, recipient_id), greatest(sender_id, recipient_id))
  where status = 'pending' and recipient_id is not null;
create index invitations_recipient_idx on public.invitations (recipient_id) where status = 'pending';
create index invitations_email_idx on public.invitations (recipient_email) where status = 'pending';

create table public.recipes (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 140),
  story        text check (char_length(story) <= 5000),        -- caption / memory
  body         text check (char_length(body) <= 20000),        -- free-text recipe
  ingredients  text check (char_length(ingredients) <= 10000),
  instructions text check (char_length(instructions) <= 20000),
  prep_minutes int check (prep_minutes between 0 and 10000),
  cook_minutes int check (cook_minutes between 0 and 10000),
  servings     text check (char_length(servings) <= 40),
  notes        text check (char_length(notes) <= 5000),
  category     text check (category in (
                 'breakfast', 'mains', 'sides', 'soups', 'salads', 'baking',
                 'desserts', 'snacks', 'drinks', 'sauces', 'preserves', 'other')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index recipes_author_created_idx on public.recipes (author_id, created_at desc);
create index recipes_created_idx on public.recipes (created_at desc);

create type public.media_kind as enum ('handwritten', 'meal');

create table public.recipe_media (
  id           uuid primary key default gen_random_uuid(),
  recipe_id    uuid not null references public.recipes (id) on delete cascade,
  kind         public.media_kind not null,
  storage_path text not null unique,
  position     smallint not null default 0,
  created_at   timestamptz not null default now()
);
create index recipe_media_recipe_idx on public.recipe_media (recipe_id, position);

create table public.likes (
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);
create index likes_user_idx on public.likes (user_id);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  parent_id  uuid references public.comments (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_recipe_idx on public.comments (recipe_id, created_at);
create index comments_author_idx on public.comments (author_id);

create table public.recreations (
  id            uuid primary key default gen_random_uuid(),
  recipe_id     uuid not null references public.recipes (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  caption       text check (char_length(caption) <= 5000),
  modifications text check (char_length(modifications) <= 5000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index recreations_recipe_idx on public.recreations (recipe_id, created_at desc);
create index recreations_user_idx on public.recreations (user_id, created_at desc);

create table public.recreation_media (
  id            uuid primary key default gen_random_uuid(),
  recreation_id uuid not null references public.recreations (id) on delete cascade,
  storage_path  text not null unique,
  position      smallint not null default 0,
  created_at    timestamptz not null default now()
);
create index recreation_media_recreation_idx on public.recreation_media (recreation_id, position);

-- A bookmark, never a copy: ownership stays with the original author.
create table public.saved_recipes (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index saved_recipes_user_idx on public.saved_recipes (user_id, created_at desc);

create type public.notification_type as enum (
  'invitation_received', 'invitation_accepted', 'new_recipe', 'recipe_liked',
  'recipe_commented', 'comment_replied', 'recipe_recreated');

-- Notifications store only references. Titles etc. are read through the normal
-- privacy rules, so a notification can never reveal a recipe the reader can't see.
create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  actor_id      uuid references public.profiles (id) on delete cascade,
  type          public.notification_type not null,
  recipe_id     uuid references public.recipes (id) on delete cascade,
  comment_id    uuid references public.comments (id) on delete cascade,
  recreation_id uuid references public.recreations (id) on delete cascade,
  invitation_id uuid references public.invitations (id) on delete cascade,
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);

create table public.notification_preferences (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  invitations boolean not null default true,
  new_recipes boolean not null default true,
  likes       boolean not null default true,
  comments    boolean not null default true,
  recreations boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Private helper functions (used by the privacy rules)
-- -----------------------------------------------------------------------------

create function private.is_connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.connections c
    where c.user_a = least(a, b) and c.user_b = greatest(a, b)
  );
$$;

-- Can the signed-in user see recipes written by `author`?
create function private.can_view_author(author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and (author = auth.uid() or private.is_connected(auth.uid(), author));
$$;

create function private.can_view_recipe(p_recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = p_recipe and private.can_view_author(r.author_id)
  );
$$;

-- Basic profile details are visible to yourself, your family, anyone you have a
-- pending invitation with, and people who took part in a recipe you can see.
create function private.can_see_profile(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
       target = auth.uid()
    or private.is_connected(auth.uid(), target)
    or exists (select 1 from public.invitations i
               where i.status = 'pending'
                 and ((i.sender_id = auth.uid() and i.recipient_id = target)
                   or (i.sender_id = target and i.recipient_id = auth.uid())))
    or exists (select 1 from public.comments c
               where c.author_id = target and private.can_view_recipe(c.recipe_id))
    or exists (select 1 from public.recreations rc
               where rc.user_id = target and private.can_view_recipe(rc.recipe_id))
    or exists (select 1 from public.likes l
               where l.user_id = target and private.can_view_recipe(l.recipe_id))
  );
$$;

-- Can the signed-in user see this stored image?
create function private.can_view_media(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipe_media m
                 where m.storage_path = p_path and private.can_view_recipe(m.recipe_id))
      or exists (select 1 from public.recreation_media m
                 join public.recreations rc on rc.id = m.recreation_id
                 where m.storage_path = p_path and private.can_view_recipe(rc.recipe_id));
$$;

create function private.can_see_avatar(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
                 where p.avatar_path = p_path and private.can_see_profile(p.id));
$$;

-- Insert a notification unless the recipient has switched that kind off.
create function private.notify(
  p_recipient uuid, p_actor uuid, p_type public.notification_type,
  p_recipe uuid default null, p_comment uuid default null,
  p_recreation uuid default null, p_invitation uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  prefs public.notification_preferences;
  wanted boolean := true;
begin
  if p_recipient is null or p_recipient = p_actor then
    return;
  end if;
  select * into prefs from public.notification_preferences where user_id = p_recipient;
  if found then
    wanted := case p_type
      when 'invitation_received' then prefs.invitations
      when 'invitation_accepted' then prefs.invitations
      when 'new_recipe'          then prefs.new_recipes
      when 'recipe_liked'        then prefs.likes
      when 'recipe_commented'    then prefs.comments
      when 'comment_replied'     then prefs.comments
      when 'recipe_recreated'    then prefs.recreations
    end;
  end if;
  if wanted then
    insert into public.notifications
      (recipient_id, actor_id, type, recipe_id, comment_id, recreation_id, invitation_id)
    values
      (p_recipient, p_actor, p_type, p_recipe, p_comment, p_recreation, p_invitation);
  end if;
end;
$$;

create function private.connect(a uuid, b uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.connections (user_a, user_b)
  values (least(a, b), greatest(a, b))
  on conflict do nothing;
$$;

create function private.new_token() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/=', '-_');
$$;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- New account → profile, preferences, and any invitations sent to their email
-- -----------------------------------------------------------------------------

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_display  text;
  v_base     text;
  v_username text;
  v_n        int := 0;
  inv        record;
begin
  v_display := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
                        split_part(new.email, '@', 1));
  v_base := lower(regexp_replace(
              coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)),
              '[^a-zA-Z0-9_.]', '', 'g'));
  if char_length(v_base) < 3 then
    v_base := v_base || 'cook';
  end if;
  v_base := left(v_base, 26);
  v_username := v_base;
  while exists (select 1 from public.profiles where username = v_username) loop
    v_n := v_n + 1;
    v_username := v_base || v_n::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, left(v_display, 60));
  insert into public.notification_preferences (user_id) values (new.id);

  -- Someone invited this email address before the account existed.
  for inv in
    select i.id, i.sender_id from public.invitations i
    where i.status = 'pending' and i.recipient_id is null
      and i.recipient_email = lower(new.email)
      and (i.expires_at is null or i.expires_at > now())
  loop
    begin
      update public.invitations set recipient_id = new.id where id = inv.id;
      perform private.notify(new.id, inv.sender_id, 'invitation_received', p_invitation => inv.id);
    exception when unique_violation then
      null; -- already has a pending invitation from this sender
    end;
  end loop;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Notification triggers
-- -----------------------------------------------------------------------------

create function private.on_recipe_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  member uuid;
begin
  for member in
    select case when c.user_a = new.author_id then c.user_b else c.user_a end
    from public.connections c
    where c.user_a = new.author_id or c.user_b = new.author_id
  loop
    perform private.notify(member, new.author_id, 'new_recipe', p_recipe => new.id);
  end loop;
  return new;
end;
$$;
create trigger recipes_notify after insert on public.recipes
  for each row execute function private.on_recipe_created();

create function private.on_like_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify((select author_id from public.recipes where id = new.recipe_id),
                         new.user_id, 'recipe_liked', p_recipe => new.recipe_id);
  return new;
end;
$$;
create trigger likes_notify after insert on public.likes
  for each row execute function private.on_like_created();

-- Replies are one level deep and must belong to the same recipe.
create function private.check_comment_parent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  parent public.comments;
begin
  if new.parent_id is not null then
    select * into parent from public.comments where id = new.parent_id;
    if not found or parent.recipe_id <> new.recipe_id then
      raise exception 'Reply must belong to the same recipe';
    end if;
    if parent.parent_id is not null then
      raise exception 'Replies can only be made to top-level comments';
    end if;
  end if;
  return new;
end;
$$;
create trigger comments_check_parent before insert on public.comments
  for each row execute function private.check_comment_parent();

create function private.on_comment_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_recipe_author uuid;
  v_parent_author uuid;
begin
  select author_id into v_recipe_author from public.recipes where id = new.recipe_id;
  if new.parent_id is not null then
    select author_id into v_parent_author from public.comments where id = new.parent_id;
    perform private.notify(v_parent_author, new.author_id, 'comment_replied',
                           p_recipe => new.recipe_id, p_comment => new.id);
  end if;
  if v_parent_author is distinct from v_recipe_author then
    perform private.notify(v_recipe_author, new.author_id, 'recipe_commented',
                           p_recipe => new.recipe_id, p_comment => new.id);
  end if;
  return new;
end;
$$;
create trigger comments_notify after insert on public.comments
  for each row execute function private.on_comment_created();

create function private.on_recreation_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify((select author_id from public.recipes where id = new.recipe_id),
                         new.user_id, 'recipe_recreated',
                         p_recipe => new.recipe_id, p_recreation => new.id);
  return new;
end;
$$;
create trigger recreations_notify after insert on public.recreations
  for each row execute function private.on_recreation_created();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger recipes_updated_at before update on public.recipes
  for each row execute function private.set_updated_at();
create trigger comments_updated_at before update on public.comments
  for each row execute function private.set_updated_at();
create trigger recreations_updated_at before update on public.recreations
  for each row execute function private.set_updated_at();
create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------

alter table public.profiles                 enable row level security;
alter table public.connections              enable row level security;
alter table public.invitations              enable row level security;
alter table public.recipes                  enable row level security;
alter table public.recipe_media             enable row level security;
alter table public.likes                    enable row level security;
alter table public.comments                 enable row level security;
alter table public.recreations              enable row level security;
alter table public.recreation_media         enable row level security;
alter table public.saved_recipes            enable row level security;
alter table public.notifications            enable row level security;
alter table public.notification_preferences enable row level security;

-- Profiles
create policy "see permitted profiles" on public.profiles
  for select to authenticated using (private.can_see_profile(id));
create policy "edit own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Connections: you only ever see your own circle, never anyone else's.
create policy "see own connections" on public.connections
  for select to authenticated using (auth.uid() in (user_a, user_b));

-- Invitations: sender and recipient only. Changes go through functions below.
create policy "see own invitations" on public.invitations
  for select to authenticated using (auth.uid() in (sender_id, recipient_id));

-- Recipes: author and direct family. Created via publish_recipe().
create policy "family can read recipes" on public.recipes
  for select to authenticated using (private.can_view_author(author_id));
create policy "author edits recipe" on public.recipes
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "author deletes recipe" on public.recipes
  for delete to authenticated using (author_id = auth.uid());

create policy "read media of visible recipes" on public.recipe_media
  for select to authenticated using (private.can_view_recipe(recipe_id));
create policy "author removes media" on public.recipe_media
  for delete to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = auth.uid()));

-- Likes
create policy "read likes of visible recipes" on public.likes
  for select to authenticated using (private.can_view_recipe(recipe_id));
create policy "like visible recipes" on public.likes
  for insert to authenticated with check (user_id = auth.uid() and private.can_view_recipe(recipe_id));
create policy "unlike" on public.likes
  for delete to authenticated using (user_id = auth.uid());

-- Comments
create policy "read comments of visible recipes" on public.comments
  for select to authenticated using (private.can_view_recipe(recipe_id));
create policy "comment on visible recipes" on public.comments
  for insert to authenticated with check (author_id = auth.uid() and private.can_view_recipe(recipe_id));
create policy "edit own comment" on public.comments
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "delete own comment or on own recipe" on public.comments
  for delete to authenticated using (
    author_id = auth.uid()
    or exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = auth.uid()));

-- "I made this" updates: visible to whoever can see the original recipe.
create policy "read recreations of visible recipes" on public.recreations
  for select to authenticated using (private.can_view_recipe(recipe_id));
create policy "edit own recreation" on public.recreations
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own recreation" on public.recreations
  for delete to authenticated using (user_id = auth.uid());

create policy "read media of visible recreations" on public.recreation_media
  for select to authenticated using (exists (
    select 1 from public.recreations rc
    where rc.id = recreation_id and private.can_view_recipe(rc.recipe_id)));

-- Saved recipes: private to their owner, and only while access lasts.
create policy "read own saves" on public.saved_recipes
  for select to authenticated using (user_id = auth.uid() and private.can_view_recipe(recipe_id));
create policy "save visible recipes" on public.saved_recipes
  for insert to authenticated with check (user_id = auth.uid() and private.can_view_recipe(recipe_id));
create policy "unsave" on public.saved_recipes
  for delete to authenticated using (user_id = auth.uid());

-- Notifications
create policy "read own notifications" on public.notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy "mark own notifications read" on public.notifications
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "delete own notifications" on public.notifications
  for delete to authenticated using (recipient_id = auth.uid());

create policy "read own preferences" on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());
create policy "edit own preferences" on public.notification_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Views (run with the reader's permissions, so the rules above still apply)
-- -----------------------------------------------------------------------------

-- The signed-in user's family circle.
create view public.family_members with (security_invoker = true) as
  select case when c.user_a = auth.uid() then c.user_b else c.user_a end as member_id,
         c.created_at as connected_at
  from public.connections c
  where auth.uid() in (c.user_a, c.user_b);

-- Chronological home feed: recipes and "I made this" updates from yourself and
-- your direct family. Updates on recipes you can't see are excluded.
create view public.feed_items with (security_invoker = true) as
  select 'recipe'::text as kind, r.id as item_id, r.id as recipe_id,
         r.author_id as actor_id, r.created_at
  from public.recipes r
  union all
  select 'recreation'::text, rc.id, rc.recipe_id, rc.user_id, rc.created_at
  from public.recreations rc
  where private.can_view_author(rc.user_id);

-- -----------------------------------------------------------------------------
-- Functions the app calls (RPC)
-- -----------------------------------------------------------------------------

-- Exact-match lookup by @username or email. No partial search, so nobody can
-- browse the member list.
create function public.find_person(p_query text)
returns table (id uuid, username text, display_name text, avatar_path text, relationship text)
language plpgsql stable security definer set search_path = '' as $$
declare
  q text := lower(btrim(p_query));
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  q := ltrim(q, '@');
  if position('@' in q) > 0 then
    select u.id into v_id from auth.users u where lower(u.email) = q;
  else
    select p.id into v_id from public.profiles p where p.username = q;
  end if;
  if v_id is null then
    return;
  end if;
  return query
    select p.id, p.username, p.display_name,
           case when private.can_see_profile(p.id) then p.avatar_path end,
           case
             when p.id = auth.uid() then 'self'
             when private.is_connected(auth.uid(), p.id) then 'family'
             when exists (select 1 from public.invitations i where i.status = 'pending'
                          and i.sender_id = auth.uid() and i.recipient_id = p.id) then 'invited'
             when exists (select 1 from public.invitations i where i.status = 'pending'
                          and i.sender_id = p.id and i.recipient_id = auth.uid()) then 'invited_you'
             else 'none'
           end
    from public.profiles p where p.id = v_id;
end;
$$;

create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select lower(btrim(p_username)) ~ '^[a-z0-9_.]{3,30}$'
     and not exists (select 1 from public.profiles where username = lower(btrim(p_username)));
$$;

-- Returns 'sent', 'connected' (they had already invited you), or 'already_family'.
create function public.send_invitation(p_recipient uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  reverse_inv uuid;
  new_inv uuid;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if p_recipient is null or p_recipient = me then
    raise exception 'You cannot invite yourself';
  end if;
  if not exists (select 1 from public.profiles where id = p_recipient) then
    raise exception 'Person not found';
  end if;
  if private.is_connected(me, p_recipient) then
    return 'already_family';
  end if;
  select id into reverse_inv from public.invitations
  where status = 'pending' and sender_id = p_recipient and recipient_id = me;
  if reverse_inv is not null then
    perform public.accept_invitation(reverse_inv);
    return 'connected';
  end if;
  if exists (select 1 from public.invitations where status = 'pending'
             and sender_id = me and recipient_id = p_recipient) then
    return 'sent';
  end if;
  insert into public.invitations (sender_id, recipient_id)
  values (me, p_recipient) returning id into new_inv;
  perform private.notify(p_recipient, me, 'invitation_received', p_invitation => new_inv);
  return 'sent';
end;
$$;

-- A single-use link you can send by WhatsApp, SMS or email. Valid for 30 days.
-- Optionally tied to an email address so it shows up when they sign up.
create function public.create_invite_link(p_email text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_token text := private.new_token();
  v_email text := nullif(lower(btrim(p_email)), '');
begin
  if me is null then raise exception 'Not signed in'; end if;
  insert into public.invitations (sender_id, recipient_email, token, expires_at)
  values (me, v_email, v_token, now() + interval '30 days');
  return v_token;
end;
$$;

-- Invite by email: invites an existing member directly, otherwise makes a link.
-- Returns json: {"result": "sent"|"connected"|"already_family"|"link", "token": ...}
create function public.invite_by_email(p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address';
  end if;
  select u.id into v_id from auth.users u where lower(u.email) = v_email;
  if v_id is not null then
    return jsonb_build_object('result', public.send_invitation(v_id));
  end if;
  return jsonb_build_object('result', 'link', 'token', public.create_invite_link(v_email));
end;
$$;

-- What someone opening an invitation link sees. Works before sign-in, but
-- reveals only the sender's name.
create function public.get_invite_preview(p_token text)
returns table (sender_display_name text, sender_username text, is_valid boolean)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.username,
         (i.status = 'pending' and (i.expires_at is null or i.expires_at > now()))
  from public.invitations i
  join public.profiles p on p.id = i.sender_id
  where i.token = p_token;
$$;

create function public.accept_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitations;
begin
  select * into inv from public.invitations where id = p_invitation for update;
  if not found or inv.recipient_id is distinct from auth.uid() or inv.status <> 'pending' then
    raise exception 'Invitation not found';
  end if;
  update public.invitations set status = 'accepted', responded_at = now() where id = inv.id;
  perform private.connect(inv.sender_id, inv.recipient_id);
  perform private.notify(inv.sender_id, inv.recipient_id, 'invitation_accepted', p_invitation => inv.id);
end;
$$;

-- Returns the sender's username so the app can go to their profile.
create function public.accept_invite_link(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  inv public.invitations;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into inv from public.invitations where token = p_token for update;
  if not found or inv.status <> 'pending' or (inv.expires_at is not null and inv.expires_at <= now()) then
    raise exception 'This invitation link is no longer valid';
  end if;
  if inv.sender_id = me then
    raise exception 'This is your own invitation link';
  end if;
  -- Clear any other pending invitation between the two of you first.
  update public.invitations set status = 'accepted', responded_at = now()
  where status = 'pending' and id <> inv.id
    and ((sender_id = inv.sender_id and recipient_id = me)
      or (sender_id = me and recipient_id = inv.sender_id));
  update public.invitations
  set status = 'accepted', responded_at = now(), recipient_id = me
  where id = inv.id;
  perform private.connect(inv.sender_id, me);
  perform private.notify(inv.sender_id, me, 'invitation_accepted', p_invitation => inv.id);
  return (select username from public.profiles where id = inv.sender_id);
end;
$$;

create function public.decline_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitations set status = 'declined', responded_at = now()
  where id = p_invitation and recipient_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Invitation not found'; end if;
end;
$$;

create function public.cancel_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitations set status = 'cancelled', responded_at = now()
  where id = p_invitation and sender_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Invitation not found'; end if;
end;
$$;

-- Removing someone revokes access both ways immediately and tidies up
-- notifications between you.
create function public.remove_connection(p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in'; end if;
  delete from public.connections
  where user_a = least(me, p_other) and user_b = greatest(me, p_other);
  if not found then raise exception 'Not in your family circle'; end if;
  delete from public.notifications
  where (recipient_id = me and actor_id = p_other)
     or (recipient_id = p_other and actor_id = me);
end;
$$;

-- Publish a recipe and its images in one step.
-- p_media: [{"path": "<your-user-id>/<file>", "kind": "handwritten" | "meal"}, ...]
-- Needs a title plus either some recipe text or a handwritten recipe image.
create function public.publish_recipe(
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
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  item jsonb;
  v_pos int := 0;
  has_text boolean;
  has_card boolean;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if coalesce(btrim(p_title), '') = '' then
    raise exception 'Please give your recipe a title';
  end if;
  if jsonb_typeof(coalesce(p_media, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid media';
  end if;
  has_text := coalesce(btrim(p_body), '') <> ''
           or coalesce(btrim(p_ingredients), '') <> ''
           or coalesce(btrim(p_instructions), '') <> '';
  has_card := exists (select 1 from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) e
                      where e ->> 'kind' = 'handwritten');
  if not has_text and not has_card then
    raise exception 'Please add the recipe itself — type it, or upload a photo of it';
  end if;

  insert into public.recipes (author_id, title, story, body, ingredients, instructions,
                              prep_minutes, cook_minutes, servings, notes, category)
  values (me, btrim(p_title), nullif(btrim(p_story), ''), nullif(btrim(p_body), ''),
          nullif(btrim(p_ingredients), ''), nullif(btrim(p_instructions), ''),
          p_prep_minutes, p_cook_minutes, nullif(btrim(p_servings), ''),
          nullif(btrim(p_notes), ''), nullif(p_category, ''))
  returning id into v_id;

  for item in select * from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) loop
    if (item ->> 'path') not like me::text || '/%'
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'recipe-media' and o.name = item ->> 'path') then
      raise exception 'Image not found: %', item ->> 'path';
    end if;
    insert into public.recipe_media (recipe_id, kind, storage_path, position)
    values (v_id, (item ->> 'kind')::public.media_kind, item ->> 'path', v_pos);
    v_pos := v_pos + 1;
  end loop;

  return v_id;
end;
$$;

-- "I made this": photos and/or a caption, linked to the original recipe.
-- p_photos: ["<your-user-id>/<file>", ...]
create function public.record_recreation(
  p_recipe uuid,
  p_caption text default null,
  p_modifications text default null,
  p_photos jsonb default '[]'::jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_id uuid;
  v_path text;
  v_pos int := 0;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if not private.can_view_recipe(p_recipe) then
    raise exception 'Recipe not found';
  end if;
  if jsonb_typeof(coalesce(p_photos, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid photos';
  end if;
  if coalesce(btrim(p_caption), '') = '' and coalesce(btrim(p_modifications), '') = ''
     and jsonb_array_length(coalesce(p_photos, '[]'::jsonb)) = 0 then
    raise exception 'Add a photo or a few words about how it went';
  end if;

  insert into public.recreations (recipe_id, user_id, caption, modifications)
  values (p_recipe, me, nullif(btrim(p_caption), ''), nullif(btrim(p_modifications), ''))
  returning id into v_id;

  for v_path in select * from jsonb_array_elements_text(coalesce(p_photos, '[]'::jsonb)) loop
    if v_path not like me::text || '/%'
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'recipe-media' and o.name = v_path) then
      raise exception 'Image not found: %', v_path;
    end if;
    insert into public.recreation_media (recreation_id, storage_path, position)
    values (v_id, v_path, v_pos);
    v_pos := v_pos + 1;
  end loop;

  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissions: nothing for signed-out visitors; signed-in users only get what
-- the policies above allow.
-- -----------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant select on public.profiles, public.connections, public.invitations, public.recipes,
  public.recipe_media, public.likes, public.comments, public.recreations,
  public.recreation_media, public.saved_recipes, public.notifications,
  public.notification_preferences, public.family_members, public.feed_items
  to authenticated;

grant update (username, display_name, bio, avatar_path) on public.profiles to authenticated;
grant update (title, story, body, ingredients, instructions, prep_minutes, cook_minutes,
              servings, notes, category) on public.recipes to authenticated;
grant delete on public.recipes, public.recipe_media to authenticated;
grant insert (recipe_id, user_id), delete on public.likes to authenticated;
grant insert (recipe_id, author_id, parent_id, body), delete on public.comments to authenticated;
grant update (body) on public.comments to authenticated;
grant update (caption, modifications), delete on public.recreations to authenticated;
grant insert (user_id, recipe_id), delete on public.saved_recipes to authenticated;
grant update (read_at), delete on public.notifications to authenticated;
grant update (invitations, new_recipes, likes, comments, recreations)
  on public.notification_preferences to authenticated;

grant execute on function
  private.is_connected(uuid, uuid), private.can_view_author(uuid),
  private.can_view_recipe(uuid), private.can_see_profile(uuid),
  private.can_view_media(text), private.can_see_avatar(text)
  to authenticated;

grant execute on function
  public.find_person(text), public.send_invitation(uuid), public.create_invite_link(text),
  public.invite_by_email(text), public.accept_invitation(uuid), public.accept_invite_link(text),
  public.decline_invitation(uuid), public.cancel_invitation(uuid), public.remove_connection(uuid),
  public.publish_recipe(text, text, text, text, text, int, int, text, text, text, jsonb),
  public.record_recreation(uuid, text, text, jsonb)
  to authenticated;

-- Needed on the sign-up and invitation pages before someone has an account.
grant execute on function public.username_available(text), public.get_invite_preview(text)
  to anon, authenticated;

-- Future tables/functions are locked down by default too.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Photo storage (private buckets; files live under "<owner-user-id>/...")
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('recipe-media', 'recipe-media', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('avatars', 'avatars', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('recipe-media', 'avatars')
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy "replace own files" on storage.objects
  for update to authenticated
  using (bucket_id in ('recipe-media', 'avatars')
         and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('recipe-media', 'avatars')
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy "delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id in ('recipe-media', 'avatars')
         and (storage.foldername(name))[1] = auth.uid()::text);

create policy "view permitted recipe images" on storage.objects
  for select to authenticated
  using (bucket_id = 'recipe-media'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or private.can_view_media(name)));

create policy "view permitted avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or private.can_see_avatar(name)));

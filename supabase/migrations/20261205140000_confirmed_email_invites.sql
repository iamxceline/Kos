-- Invitations sent to an email address are only handed to an account once that
-- account has confirmed it owns the address. Otherwise someone could sign up
-- with a relative's email and pick up invitations meant for them.

create function private.attach_email_invitations(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv record;
begin
  for inv in
    select i.id, i.sender_id from public.invitations i
    where i.status = 'pending' and i.recipient_id is null
      and i.recipient_email = lower(p_email)
      and i.sender_id <> p_user
      and (i.expires_at is null or i.expires_at > now())
  loop
    begin
      update public.invitations set recipient_id = p_user where id = inv.id;
      perform private.notify(p_user, inv.sender_id, 'invitation_received', p_invitation => inv.id);
    exception when unique_violation then
      null; -- already has a pending invitation from this sender
    end;
  end loop;
end;
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_display  text;
  v_base     text;
  v_username text;
  v_n        int := 0;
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

  if new.email_confirmed_at is not null then
    perform private.attach_email_invitations(new.id, new.email);
  end if;
  return new;
end;
$$;

create function private.handle_user_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.attach_email_invitations(new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.handle_user_confirmed();

revoke all on function private.attach_email_invitations(uuid, text),
  private.handle_user_confirmed() from public, anon, authenticated;

-- Email lookups only find people who have confirmed their address.
create or replace function public.find_person(p_query text)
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
    select u.id into v_id from auth.users u
    where lower(u.email) = q and u.email_confirmed_at is not null;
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

-- Same for invite_by_email: an unconfirmed account doesn't count as a member yet.
create or replace function public.invite_by_email(p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address';
  end if;
  select u.id into v_id from auth.users u
  where lower(u.email) = v_email and u.email_confirmed_at is not null;
  if v_id is not null then
    return jsonb_build_object('result', public.send_invitation(v_id));
  end if;
  return jsonb_build_object('result', 'link', 'token', public.create_invite_link(v_email));
end;
$$;

grant execute on function public.find_person(text), public.invite_by_email(text) to authenticated;

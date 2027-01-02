-- Mercatus | Business owner access for reviews, replies and posts
-- This migration applies changes. Review the grants and test in development first.
-- No business, account or sample data is created. Existing parent rules stay in place.
-- Use the signed-in user's Supabase session in the API. Omit product_id until the
-- owner has read access to the shop's products. Review creation is for sample data.
-- Run the complete file. A single DO statement keeps all changes atomic.
do $mercatus_owner_access$
declare
  link record;
  target regclass;
  t regclass;
  seq regclass;
begin
  -- Abort immediately if concurrent writes or schema changes hold the lock.
  lock table public.reviews, public.review_replies, public.posts in share row exclusive mode nowait;

  foreach target in array array['public.reviews'::regclass,
                               'public.review_replies'::regclass,
                               'public.posts'::regclass] loop
    if not (select relrowsecurity from pg_class where oid = target) then
      raise exception 'Expected RLS already enabled on %', target;
    end if;
    if exists (select 1 from pg_policy where polrelid = target) then
      raise exception 'Policies already exist on %. Review them first.', target;
    end if;
  end loop;

  for link in select * from (values
    ('public.businesses'::regclass, 'owner_id', 'auth.users'::regclass),
    ('public.reviews'::regclass, 'business_id', 'public.businesses'::regclass),
    ('public.posts'::regclass, 'business_id', 'public.businesses'::regclass),
    ('public.review_replies'::regclass, 'review_id', 'public.reviews'::regclass)
  ) as expected(src, field, dest) loop
    if not exists (
      select 1 from pg_constraint c
      join pg_attribute s on s.attrelid = c.conrelid and s.attnum = c.conkey[1]
      join pg_attribute d on d.attrelid = c.confrelid and d.attnum = c.confkey[1]
      where c.contype = 'f' and c.convalidated and cardinality(c.conkey) = 1
        and c.conrelid = link.src and s.attname = link.field
        and c.confrelid = link.dest and d.attname = 'id'
    ) then
      raise exception 'Check foreign key %.% to %.id', link.src, link.field, link.dest;
    end if;
  end loop;

  foreach target in array array['public.businesses'::regclass,'public.products'::regclass] loop
    if not has_table_privilege('authenticated',target,'SELECT') then
      raise exception 'Signed-in users need SELECT on % for the ownership checks.',target;
    end if;
    -- A hidden products table simply prevents attaching products until visible.
    if target = 'public.businesses'::regclass
       and (select relrowsecurity from pg_class where oid = target)
       and not exists (select 1 from pg_policy where polrelid = target and polcmd in ('r','*')
           and polpermissive and (0 = any(polroles) or 'authenticated'::regrole::oid = any(polroles))) then
      raise exception 'Check the signed-in SELECT policy on % first.', target;
    end if;
  end loop;
  if exists (
    select 1 from pg_attribute a
    where a.attrelid = 'public.products'::regclass and a.attname = 'id'
      and a.atttypid <> 'uuid'::regtype
  ) then
    raise exception 'Check products.id type. Expected UUID.';
  end if;

  -- Avoid overwriting custom public grants or column-level rules on a shared project.
  if exists (
    select 1 from pg_class c cross join lateral aclexplode(c.relacl) g
    where c.oid in ('public.reviews'::regclass, 'public.review_replies'::regclass, 'public.posts'::regclass)
      and g.grantee = 0
  ) or exists (
    select 1 from pg_attribute a cross join lateral aclexplode(a.attacl) g
    where a.attrelid in ('public.reviews'::regclass, 'public.review_replies'::regclass, 'public.posts'::regclass)
      and g.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
  ) then
    raise exception 'Custom PUBLIC or per-column API grants exist. Review them before applying.';
  end if;

  -- Narrow the ordinary API roles to the actions and fields used by the routes.
  -- The user ID comes from Supabase Auth. A business ID in the request is never proof.
  revoke all privileges on public.reviews, public.posts, public.review_replies
    from anon, authenticated;
  grant select, delete on public.reviews, public.posts to authenticated;
  grant select on public.review_replies to authenticated;
  grant insert (business_id, product_id, reviewer_name, rating, review_text)
    on public.reviews to authenticated;
  grant update (sentiment) on public.reviews to authenticated;
  grant insert (review_id, reply_text, is_ai_generated, status)
    on public.review_replies to authenticated;
  grant insert (business_id, product_id, platform, caption, image_url, status, scheduled_at),
        update (product_id, platform, caption, image_url, status, scheduled_at)
    on public.posts to authenticated;

  -- Generated identity and UUID columns require no additional sequence grant.
  foreach t in array array['public.reviews'::regclass, 'public.review_replies'::regclass,
                           'public.posts'::regclass] loop
    if exists(select 1 from pg_attribute where attrelid = t and attname = 'id' and attidentity = '') then
      seq := pg_get_serial_sequence(t::text, 'id')::regclass;
      if seq is not null then
        execute format('grant usage on sequence %s to authenticated',seq);
      end if;
    end if;
  end loop;

  -- Owners can see and delete their own reviews and update only their sentiment.
  create policy reviews_owner_read on public.reviews for select to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

  create policy reviews_owner_insert on public.reviews for insert to authenticated
  with check (
    business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
    and (product_id is null or exists (
      select 1 from public.products p
      where p.id = reviews.product_id and p.business_id = reviews.business_id
    ))
  );

  create policy reviews_owner_sentiment on public.reviews for update to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

  create policy reviews_owner_delete on public.reviews for delete to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

  -- Replies inherit ownership through their review. No edit or delete route exists.
  create policy replies_owner_read on public.review_replies for select to authenticated
  using (exists (
    select 1 from public.reviews r join public.businesses b on b.id = r.business_id
    where r.id = review_replies.review_id and b.owner_id = (select auth.uid())
  ));

  create policy replies_owner_insert on public.review_replies for insert to authenticated
  with check (exists (
    select 1 from public.reviews r join public.businesses b on b.id = r.business_id
    where r.id = review_replies.review_id and b.owner_id = (select auth.uid())
  ));

  -- For posts, check ownership and any linked product on both create and edit.
  create policy posts_owner_read on public.posts for select to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

  create policy posts_owner_insert on public.posts for insert to authenticated
  with check (
    business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
    and (product_id is null or exists (
      select 1 from public.products p
      where p.id = posts.product_id and p.business_id = posts.business_id
    ))
  );

  create policy posts_owner_edit on public.posts for update to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
  with check (
    business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
    and (product_id is null or exists (
      select 1 from public.products p
      where p.id = posts.product_id and p.business_id = posts.business_id
    ))
  );

  create policy posts_owner_delete on public.posts for delete to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

  -- Detect unexpected access inherited from a parent role. Fail closed.
  foreach t in array array['public.reviews'::regclass, 'public.review_replies'::regclass,
                           'public.posts'::regclass] loop
    if has_table_privilege('anon', t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
       or has_table_privilege('authenticated', t, 'TRUNCATE, TRIGGER')
       or not has_table_privilege('authenticated', t, 'SELECT') then
      raise exception 'Check inherited API privileges on %', t;
    end if;
  end loop;
  if has_column_privilege('authenticated', 'public.reviews', 'review_text', 'UPDATE')
     or has_column_privilege('authenticated', 'public.posts', 'business_id', 'UPDATE')
     or has_table_privilege('authenticated','public.review_replies','UPDATE, DELETE') then
    raise exception 'Unexpected inherited write privileges. Review the role grants.';
  end if;
end
$mercatus_owner_access$;

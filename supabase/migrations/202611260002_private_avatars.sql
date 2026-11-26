begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('profile-pictures','profile-pictures',false,131072,array['image/jpeg']);
create policy avatar_read on storage.objects for select to authenticated using(bucket_id='profile-pictures' and name=(select auth.uid())::text||'/avatar.jpg');
create policy avatar_create on storage.objects for insert to authenticated with check(bucket_id='profile-pictures' and name=(select auth.uid())::text||'/avatar.jpg');
create policy avatar_replace on storage.objects for update to authenticated using(bucket_id='profile-pictures' and name=(select auth.uid())::text||'/avatar.jpg') with check(bucket_id='profile-pictures' and name=(select auth.uid())::text||'/avatar.jpg');
create policy avatar_remove on storage.objects for delete to authenticated using(bucket_id='profile-pictures' and name=(select auth.uid())::text||'/avatar.jpg');
commit;

-- Hosted Storage checks object metadata before serving authenticated downloads.
create policy partner_avatar_info on storage.objects for select to authenticated using (
  bucket_id='profile-pictures' and storage.allow_only_operation('object.get_authenticated_info')
  and name=(select gym_private.partner_avatar_path())
);

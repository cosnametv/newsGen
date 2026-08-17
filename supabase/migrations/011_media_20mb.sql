-- Raise hero media upload limit to 20MB.
update storage.buckets
set file_size_limit = 20971520
where id = 'media';

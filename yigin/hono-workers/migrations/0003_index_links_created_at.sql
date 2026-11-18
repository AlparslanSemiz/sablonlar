-- İmleçli sayfalama (created_at DESC, id DESC) sıralamasını tek dizinden verir.
-- 0001'deki tek sütunlu dizin bunun öneki olduğundan gereksizdir.
CREATE INDEX links_created_at_id_idx ON links (created_at DESC, id DESC);

DROP INDEX links_created_at_idx;

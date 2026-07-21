-- Đổi unique của jobs.url từ toàn cục sang theo (user_id, url):
-- hai user cào trúng cùng một job đều giữ được bản ghi riêng gắn đúng config.
-- Chạy trên DB hiện có (drizzle `npm run db:push` cũng tạo ra thay đổi tương đương).

ALTER TABLE jobs DROP CONSTRAINT IF EXISTS jobs_url_unique;
ALTER TABLE jobs DROP CONSTRAINT IF EXISTS jobs_url_key;
ALTER TABLE jobs ADD CONSTRAINT jobs_user_url_unique UNIQUE (user_id, url);

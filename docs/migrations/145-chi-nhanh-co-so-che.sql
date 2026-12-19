-- =============================================================================
-- 145-chi-nhanh-co-so-che.sql — Chi nhánh/farm: cờ «Có sơ chế»
--
-- Tab Thu hoạch → Kế hoạch nhân sự chỉ liệt kê farm đang dùng và có sơ chế.
-- Các chi nhánh hiện có mặc định co_so_che = true để không đổi danh sách đang thấy;
-- tắt cờ cho farm không có sơ chế (dữ liệu đã lưu vẫn giữ nguyên).
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/145-chi-nhanh-co-so-che.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_var_chi_nhanh
  ADD COLUMN IF NOT EXISTS co_so_che boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.fp_var_chi_nhanh.co_so_che IS
  'Farm có nhà sơ chế — hiện trong bảng Kế hoạch nhân sự sơ chế (migration 145)';

COMMIT;

NOTIFY pgrst, 'reload schema';

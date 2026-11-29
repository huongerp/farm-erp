-- =============================================================================
-- 105-chi-phi-tai-san-so-lit.sql — Chi phí tài sản: thêm cột «Số lít» cho phiếu Nhiên liệu
--
-- App chỉ hiện ô Số lít khi loại chi phí là nhiên liệu (features/hanh-chinh/bao-tri-sua-chua/
-- core/nhien-lieu.ts); loại khác lưu NULL. Bảng đã có RLS/GRANT + trigger nhật ký — cột mới
-- tự hưởng, không cần policy riêng.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/105-chi-phi-tai-san-so-lit.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_ts_chi_phi_tai_san
  ADD COLUMN IF NOT EXISTS so_lit numeric(12,2);

ALTER TABLE public.fp_ts_chi_phi_tai_san
  DROP CONSTRAINT IF EXISTS fp_ts_chi_phi_tai_san_so_lit_check;
ALTER TABLE public.fp_ts_chi_phi_tai_san
  ADD CONSTRAINT fp_ts_chi_phi_tai_san_so_lit_check CHECK (so_lit IS NULL OR so_lit >= 0);

COMMENT ON COLUMN public.fp_ts_chi_phi_tai_san.so_lit IS 'Số lít nhiên liệu (chỉ phiếu loại Nhiên liệu), NULL với loại khác';

-- PostgREST nạp lại schema để thấy cột mới.
NOTIFY pgrst, 'reload schema';

COMMIT;

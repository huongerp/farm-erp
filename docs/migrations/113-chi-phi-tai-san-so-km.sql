-- =============================================================================
-- 113-chi-phi-tai-san-so-km.sql — Chi phí tài sản: thêm cột «Số km» cho phiếu Nhiên liệu
--
-- Số km trên đồng hồ công-tơ-mét lúc đổ nhiên liệu. App chỉ hiện ô này khi loại chi phí là
-- nhiên liệu (features/hanh-chinh/bao-tri-sua-chua/core/nhien-lieu.ts); loại khác lưu NULL.
-- Bảng đã có RLS/GRANT + trigger nhật ký — cột mới tự hưởng, không cần policy riêng.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/113-chi-phi-tai-san-so-km.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_ts_chi_phi_tai_san
  ADD COLUMN IF NOT EXISTS so_km integer;

ALTER TABLE public.fp_ts_chi_phi_tai_san
  DROP CONSTRAINT IF EXISTS fp_ts_chi_phi_tai_san_so_km_check;
ALTER TABLE public.fp_ts_chi_phi_tai_san
  ADD CONSTRAINT fp_ts_chi_phi_tai_san_so_km_check CHECK (so_km IS NULL OR so_km >= 0);

COMMENT ON COLUMN public.fp_ts_chi_phi_tai_san.so_km IS 'Số km công-tơ-mét lúc đổ nhiên liệu (chỉ phiếu loại Nhiên liệu), NULL với loại khác';

-- PostgREST nạp lại schema để thấy cột mới.
NOTIFY pgrst, 'reload schema';

COMMIT;

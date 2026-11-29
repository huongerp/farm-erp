-- =============================================================================
-- 110-bcsc-kpi-muc-tieu-xuat-khau.sql — Báo cáo sơ chế: cài mục tiêu + ngưỡng thưởng dòng
-- «Số lượng thùng xuất khẩu» theo farm × ngày hiệu lực (bảng của migration 103).
--
-- Dòng KPI 3 (thực tế = % Nải + % CP theo kg) trước đây cố định mục tiêu 85%, Đạt / có thưởng từ 80%.
-- Farm làm nải nhiều / ít khác nhau → super admin cài riêng. NULL = dùng mặc định 85% / 80%.
-- Idempotent.
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/110-bcsc-kpi-muc-tieu-xuat-khau.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu
  ADD COLUMN IF NOT EXISTS muc_tieu_xuat_khau numeric(10,4),
  ADD COLUMN IF NOT EXISTS nguong_xuat_khau numeric(10,4);

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu DROP CONSTRAINT IF EXISTS fp_var_bcsc_kmt_xk_chk;
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu ADD CONSTRAINT fp_var_bcsc_kmt_xk_chk
  CHECK (muc_tieu_xuat_khau IS NULL OR (muc_tieu_xuat_khau > 0 AND muc_tieu_xuat_khau <= 100));
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu DROP CONSTRAINT IF EXISTS fp_var_bcsc_kmt_nguong_xk_chk;
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu ADD CONSTRAINT fp_var_bcsc_kmt_nguong_xk_chk
  CHECK (nguong_xuat_khau IS NULL OR (nguong_xuat_khau >= 0 AND nguong_xuat_khau <= 100));

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu DROP CONSTRAINT IF EXISTS fp_var_bcsc_kmt_co_so_chk;
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu ADD CONSTRAINT fp_var_bcsc_kmt_co_so_chk
  CHECK (muc_tieu_nang_suat IS NOT NULL OR muc_tieu_loi IS NOT NULL
         OR muc_tieu_xuat_khau IS NOT NULL OR nguong_xuat_khau IS NOT NULL);

COMMENT ON COLUMN public.fp_var_bcsc_kpi_muc_tieu.muc_tieu_xuat_khau IS
  'Mục tiêu dòng Số lượng thùng xuất khẩu (% Nải + % CP); NULL = mặc định 85';
COMMENT ON COLUMN public.fp_var_bcsc_kpi_muc_tieu.nguong_xuat_khau IS
  'Thực tế từ ngưỡng này (%) mới Đạt / có thưởng dòng thùng xuất khẩu; NULL = mặc định 80';

COMMIT;

NOTIFY pgrst, 'reload schema';

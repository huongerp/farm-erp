-- =============================================================================
-- 121-bcsc-kpi-pham-cap-xuat-khau.sql — Báo cáo sơ chế: chọn phẩm cấp tính vào dòng KPI
-- «Số lượng thùng xuất khẩu» theo farm × ngày hiệu lực (bảng của migration 103/110).
--
-- Dòng KPI 3 trước đây cố định = % Nải + % CP (theo kg). Farm muốn cộng thêm CL, 18KG… và tự đổi về sau
-- → super admin tick danh sách phẩm cấp trong Cài đặt KPI. NULL = mặc định Nải + CP.
-- So khớp tên ở app không phân biệt hoa thường (core/bcsc-kpi.ts `computeTyLeXuatKhauPct`).
-- KPI giám sát (fn ở migration 116/119) KHÔNG đổi — vẫn kg Nải + CP.
-- Idempotent. RLS giữ nguyên (đọc theo quyền module, ghi super admin).
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/121-bcsc-kpi-pham-cap-xuat-khau.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu
  ADD COLUMN IF NOT EXISTS pham_cap_xuat_khau text[];

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu DROP CONSTRAINT IF EXISTS fp_var_bcsc_kmt_pham_cap_xk_chk;
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu ADD CONSTRAINT fp_var_bcsc_kmt_pham_cap_xk_chk
  CHECK (pham_cap_xuat_khau IS NULL OR cardinality(pham_cap_xuat_khau) BETWEEN 1 AND 50);

ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu DROP CONSTRAINT IF EXISTS fp_var_bcsc_kmt_co_so_chk;
ALTER TABLE public.fp_var_bcsc_kpi_muc_tieu ADD CONSTRAINT fp_var_bcsc_kmt_co_so_chk
  CHECK (muc_tieu_nang_suat IS NOT NULL OR muc_tieu_loi IS NOT NULL
         OR muc_tieu_xuat_khau IS NOT NULL OR nguong_xuat_khau IS NOT NULL
         OR pham_cap_xuat_khau IS NOT NULL);

COMMENT ON COLUMN public.fp_var_bcsc_kpi_muc_tieu.pham_cap_xuat_khau IS
  'Tên phẩm cấp cộng % (theo kg) vào dòng Số lượng thùng xuất khẩu; NULL = mặc định Nải + CP';
COMMENT ON COLUMN public.fp_var_bcsc_kpi_muc_tieu.muc_tieu_xuat_khau IS
  'Mục tiêu dòng Số lượng thùng xuất khẩu (% các phẩm cấp ở pham_cap_xuat_khau); NULL = mặc định 85';

COMMIT;

NOTIFY pgrst, 'reload schema';

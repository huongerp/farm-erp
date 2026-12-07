-- =============================================================================
-- 133-bcnc-luong-ql-nt.sql — Lương giờ riêng cho Quản lý / Nhóm trưởng (bảng Thưởng vượt tháng)
--
-- Chị Hương (NSC) 08/12/2026: «cho chị cột lương của quản lý với nhóm trưởng». Công chốt: theo giờ, mức riêng,
-- thêm khối dòng QL / NT vào bảng tháng (họ không chia nhóm nên không có thưởng vượt).
--   - fp_var_vi_tri_so_che.nhom_luong: vị trí thuộc nhóm lương nào (NULL = công nhân).
--   - fp_var_bcnc_cai_dat_thuong: thêm đơn giá giờ công / giờ TC của QL và NT theo mốc «áp dụng từ ngày».
-- Bảng đã có RLS + GRANT (087 / danh mục vị trí) → cột mới dùng chung. Frontend cũ không gửi cột mới → an toàn.
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/133-bcnc-luong-ql-nt.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_var_vi_tri_so_che
  ADD COLUMN IF NOT EXISTS nhom_luong text;
ALTER TABLE public.fp_var_vi_tri_so_che
  DROP CONSTRAINT IF EXISTS fp_var_vi_tri_so_che_nhom_luong_chk;
ALTER TABLE public.fp_var_vi_tri_so_che
  ADD CONSTRAINT fp_var_vi_tri_so_che_nhom_luong_chk CHECK (nhom_luong IS NULL OR nhom_luong IN ('quan_ly', 'nhom_truong'));
COMMENT ON COLUMN public.fp_var_vi_tri_so_che.nhom_luong IS
  'Nhóm lương giờ ở bảng Thưởng vượt tháng: quan_ly | nhom_truong; NULL = công nhân';

UPDATE public.fp_var_vi_tri_so_che SET nhom_luong = 'quan_ly'
WHERE lower(btrim(ten)) = 'ql nsc' AND nhom_luong IS NULL;
UPDATE public.fp_var_vi_tri_so_che SET nhom_luong = 'nhom_truong'
WHERE lower(btrim(ten)) LIKE 'nhóm trưởng%' AND nhom_luong IS NULL;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD COLUMN IF NOT EXISTS don_gia_gio_cong_ql numeric(12,2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS don_gia_gio_tc_ql numeric(12,2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS don_gia_gio_cong_nt numeric(12,2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS don_gia_gio_tc_nt numeric(12,2) DEFAULT 0 NOT NULL;
ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  DROP CONSTRAINT IF EXISTS fp_var_bcnc_cdt_don_gia_gio_ql_nt_chk;
ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD CONSTRAINT fp_var_bcnc_cdt_don_gia_gio_ql_nt_chk CHECK (
    don_gia_gio_cong_ql >= 0 AND don_gia_gio_tc_ql >= 0 AND don_gia_gio_cong_nt >= 0 AND don_gia_gio_tc_nt >= 0);
COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_cong_ql IS 'Lương 1 giờ công của Quản lý (đ); 0 = chưa cài';
COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_tc_ql IS 'Lương 1 giờ tăng ca của Quản lý (đ); 0 = chưa cài';
COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_cong_nt IS 'Lương 1 giờ công của Nhóm trưởng (đ); 0 = chưa cài';
COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_tc_nt IS 'Lương 1 giờ tăng ca của Nhóm trưởng (đ); 0 = chưa cài';

COMMIT;

NOTIFY pgrst, 'reload schema';

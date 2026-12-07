-- =============================================================================
-- 127-bcnc-don-gia-gio-cong-tc.sql — Đơn giá giờ công / giờ tăng ca cho bảng Thưởng vượt tháng
--
-- Chị Hương (NSC) 07/12/2026: bảng thưởng vượt đưa công nhân xem thêm cột Lương, Tiền tăng ca và
-- Tổng (lương + TC + thưởng). Công nhân sơ chế không nằm trong Bảng lương hệ thống → đơn giá giờ
-- chung theo nhà sơ chế, cài ở Cài đặt › Hệ số thưởng vượt:
--   lương   = giờ công trên phiếu × don_gia_gio_cong
--   tiền TC = giờ TC trên phiếu   × don_gia_gio_tc
-- 0 = chưa cài (cột hiện 0). Bảng đã có RLS + GRANT cấp bảng (087) → cột mới dùng chung.
--
-- Ảnh chụp chốt tháng (089) KHÔNG đổi cấu trúc: lương / TC từng ngày nằm trong jsonb chi_tiet_ngay
-- (RPC chép nguyên), tháng chốt trước migration này không có → hiện 0.
--
-- Chạy (chỉ sau khi Công duyệt):
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/127-bcnc-don-gia-gio-cong-tc.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD COLUMN IF NOT EXISTS don_gia_gio_cong numeric(12,2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS don_gia_gio_tc numeric(12,2) DEFAULT 0 NOT NULL;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  DROP CONSTRAINT IF EXISTS fp_var_bcnc_cdt_don_gia_gio_chk;
ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD CONSTRAINT fp_var_bcnc_cdt_don_gia_gio_chk CHECK (don_gia_gio_cong >= 0 AND don_gia_gio_tc >= 0);

COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_cong IS
  'Đơn giá 1 giờ công (đ) — cột Lương của bảng Thưởng vượt tháng; 0 = chưa cài';
COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.don_gia_gio_tc IS
  'Đơn giá 1 giờ tăng ca (đ) — cột Tiền tăng ca của bảng Thưởng vượt tháng; 0 = chưa cài';

COMMENT ON TABLE public.fp_farm_bcnc_chot_thang_ct IS
  'Ảnh chụp thưởng vượt thùng tháng của từng công nhân lúc chốt (chi_tiet_ngay: [{ngay, loai_chuyen, soNhom, gioCong, thungVuotQuyDoi, tien, heSoChuyen, heSoNhom, gioLam, gioTc, luong, tienTc}])';

COMMIT;

NOTIFY pgrst, 'reload schema';

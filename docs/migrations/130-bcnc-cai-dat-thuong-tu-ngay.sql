-- =============================================================================
-- 130-bcnc-cai-dat-thuong-tu-ngay.sql — Cài đặt thưởng vượt «áp dụng từ ngày»
--
-- Chị Hương 07/12/2026: hạ hệ số 1,25 → 1,1. Trước đây Cài đặt chỉ có MỘT bộ số / nhà sơ chế nên đổi giữa
-- tháng là tính lại cả những ngày đã qua của tháng chưa chốt. Từ migration này mỗi lần lưu là một «mốc»:
--   (id_chi_nhanh, tu_ngay) → đơn giá vượt, ngưỡng NS, lương giờ công / giờ TC  (fp_var_bcnc_cai_dat_thuong)
--                           → hệ số chuyền / nhóm                               (fp_var_bcnc_he_so_ns, cùng tu_ngay)
-- Ngày D tính theo mốc có tu_ngay lớn nhất ≤ D; hệ số lấy đúng các dòng cùng tu_ngay của mốc đó (thiếu = 1).
-- Dòng đang có nhận tu_ngay = 2000-01-01 («từ đầu») → số tiền hiện tại không đổi.
--
-- Bảng đã có RLS + GRANT cấp bảng + trigger nhật ký (087) → không thêm quyền.
-- Frontend cũ (upsert on_conflict=id_chi_nhanh, đọc maybeSingle) KHÔNG chạy với migration này → deploy cùng lúc.
--
-- Chạy (chỉ sau khi Công duyệt):
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/130-bcnc-cai-dat-thuong-tu-ngay.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD COLUMN IF NOT EXISTS tu_ngay date DEFAULT DATE '2000-01-01' NOT NULL;
ALTER TABLE public.fp_var_bcnc_he_so_ns
  ADD COLUMN IF NOT EXISTS tu_ngay date DEFAULT DATE '2000-01-01' NOT NULL;

-- Khoá cũ một dòng / nhà sơ chế → một dòng / nhà sơ chế / mốc.
DROP INDEX IF EXISTS public.uq_fp_var_bcnc_cdt_chi_nhanh;
CREATE UNIQUE INDEX IF NOT EXISTS uq_fp_var_bcnc_cdt_chi_nhanh_ngay
  ON public.fp_var_bcnc_cai_dat_thuong (id_chi_nhanh, tu_ngay);

DROP INDEX IF EXISTS public.uq_fp_var_bcnc_hsns;
CREATE UNIQUE INDEX IF NOT EXISTS uq_fp_var_bcnc_hsns_ngay
  ON public.fp_var_bcnc_he_so_ns (id_chi_nhanh, tu_ngay, loai_chuyen, coalesce(so_nhom, 0));

-- Mốc nào có hệ số thì cũng phải có dòng cài đặt (mốc được xác định theo bảng cài đặt).
INSERT INTO public.fp_var_bcnc_cai_dat_thuong (id_chi_nhanh, tu_ngay)
SELECT DISTINCT h.id_chi_nhanh, h.tu_ngay
FROM public.fp_var_bcnc_he_so_ns h
WHERE NOT EXISTS (
  SELECT 1 FROM public.fp_var_bcnc_cai_dat_thuong c
  WHERE c.id_chi_nhanh = h.id_chi_nhanh AND c.tu_ngay = h.tu_ngay
);

COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.tu_ngay IS
  'Mốc áp dụng: ngày D dùng dòng có tu_ngay lớn nhất ≤ D; 2000-01-01 = từ đầu';
COMMENT ON COLUMN public.fp_var_bcnc_he_so_ns.tu_ngay IS
  'Thuộc mốc cài đặt cùng tu_ngay của fp_var_bcnc_cai_dat_thuong; thiếu dòng trong mốc = hệ số 1';

COMMIT;

NOTIFY pgrst, 'reload schema';

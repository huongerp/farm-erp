-- =============================================================================
-- 132-bcnc-cach-tinh-nhan-thang.sql — Thưởng vượt: cách tính theo từng mốc cài đặt
--
-- Chị Hương 08/12/2026: «lấy hệ số nhân thẳng số thùng cho từng người». Công chốt áp từ 01/12/2026.
--   chia_quy   (cũ):  quỹ ngày = thùng vượt × đơn giá, chia theo giờ × hệ số → tổng thưởng = quỹ.
--   nhan_thang (mới): thùng vượt chia đều theo giờ cho mọi người, rồi nhân hệ số chuyền × nhóm của từng người
--                     → số thùng của người × đơn giá; tổng thưởng = quỹ × hệ số bình quân (vượt quỹ).
-- Mốc 01/12/2026 (migration 131) của cả 6 nhà chuyển sang nhan_thang; mốc «từ đầu» giữ chia_quy.
--
-- Frontend cũ không gửi cot này khi upsert → giá trị trong DB giữ nguyên; chạy trước / sau deploy đều được
-- (bản cũ vẫn tính kiểu chia quỹ cho tới khi deploy).
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/132-bcnc-cach-tinh-nhan-thang.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD COLUMN IF NOT EXISTS cach_tinh text DEFAULT 'chia_quy' NOT NULL;

ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  DROP CONSTRAINT IF EXISTS fp_var_bcnc_cdt_cach_tinh_chk;
ALTER TABLE public.fp_var_bcnc_cai_dat_thuong
  ADD CONSTRAINT fp_var_bcnc_cdt_cach_tinh_chk CHECK (cach_tinh IN ('chia_quy', 'nhan_thang'));

COMMENT ON COLUMN public.fp_var_bcnc_cai_dat_thuong.cach_tinh IS
  'chia_quy: quỹ chia theo giờ × hệ số (tổng = quỹ); nhan_thang: thùng vượt chia theo giờ rồi nhân hệ số từng người';

UPDATE public.fp_var_bcnc_cai_dat_thuong
SET cach_tinh = 'nhan_thang', tg_cap_nhat = now()
WHERE tu_ngay = DATE '2026-12-01';

COMMIT;

NOTIFY pgrst, 'reload schema';

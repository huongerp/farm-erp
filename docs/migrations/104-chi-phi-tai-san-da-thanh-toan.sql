-- =============================================================================
-- 104-chi-phi-tai-san-da-thanh-toan.sql — Chi phí tài sản: thêm trạng thái «Đã thanh toán»
--
-- Danh mục fp_ts_trang_thai_chi_phi_tai_san có 1=CHO_DUYET, 2=DA_DUYET, 3=KHONG_DUYET,
-- 4=TRICH_QUY (079). Thêm 5=DA_THANH_TOAN. App map cố định id → enum ở
-- features/hanh-chinh/bao-tri-sua-chua/services/chi-phi-tai-san-db.service.ts (5 → 'da_thanh_toan').
-- Trigger sync_ten_trang_thai tự điền ten_trang_thai khi phiếu đổi sang id 5.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/104-chi-phi-tai-san-da-thanh-toan.sql
-- =============================================================================

BEGIN;

INSERT INTO public.fp_ts_trang_thai_chi_phi_tai_san (id, ma, ten, thu_tu, ghi_chu)
OVERRIDING SYSTEM VALUE
VALUES (5, 'DA_THANH_TOAN', 'Đã thanh toán', 5, 'Phiếu đã thanh toán')
ON CONFLICT (id) DO NOTHING;

-- Cột id là IDENTITY: đẩy sequence qua id lớn nhất để lần thêm tay sau không đụng id 5.
SELECT setval(
  'public.fp_ts_trang_thai_chi_phi_tai_san_id_seq',
  (SELECT max(id) FROM public.fp_ts_trang_thai_chi_phi_tai_san)
);

COMMIT;

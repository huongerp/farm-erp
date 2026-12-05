-- =============================================================================
-- 122 — Đánh giá đầu vào: người KỸ THUẬT cân mẫu buồng của chuyến
-- =============================================================================
-- Khách cần cột «Kỹ thuật» ở «Nhật ký cân mẫu buồng đầu vào» (Detail tổng ngày + bản in). Người nhập phiếu
-- (id_nguoi_tao) có thể khác người cân → thêm cột riêng, chọn trong form phiếu (mặc định = người đang đăng nhập).
-- NULL = chưa chọn (phiếu cũ) — app hiện tên người tạo, in nghiêng, làm dự phòng. Không backfill.
--
-- RLS / trigger nhật ký (016) của fp_farm_dgdv đã phủ cả dòng → cột mới không cần policy riêng.
-- View danh sách v_fp_farm_dgdv_tong_chuyen liệt kê cột tường minh → thêm id_ky_thuat NỐI CUỐI
-- (CREATE OR REPLACE VIEW chỉ cho thêm cột ở đuôi).
-- Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/122-dgdv-ky-thuat.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_farm_dgdv
  ADD COLUMN IF NOT EXISTS id_ky_thuat bigint REFERENCES public.fp_var_nhan_vien(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.fp_farm_dgdv.id_ky_thuat IS
  'Nhân viên kỹ thuật cân mẫu buồng của chuyến (migration 122); NULL = chưa chọn — app hiện người tạo phiếu';

CREATE INDEX IF NOT EXISTS idx_fp_farm_dgdv_id_ky_thuat ON public.fp_farm_dgdv (id_ky_thuat) WHERE id_ky_thuat IS NOT NULL;

CREATE OR REPLACE VIEW public.v_fp_farm_dgdv_tong_chuyen
WITH (security_invoker = true) AS
SELECT p.id,
       p.ngay,
       p.chuyen,
       p.nam,
       p.tuan,
       p.id_chi_nhanh,
       cn.ten_chi_nhanh,
       p.trang_thai,
       p.ghi_chu,
       p.id_nguoi_tao,
       p.tg_tao,
       p.tg_cap_nhat,
       COALESCE(d.so_luong, 0)::bigint AS tong_so_luong,
       COALESCE(n.dut_day, 0)::bigint AS tong_dut_day,
       (COALESCE(d.so_luong, 0) + COALESCE(n.dut_day, 0))::bigint AS tong_thu,
       COALESCE(d.so_luong_huy, 0)::bigint AS ksc,
       p.gio_can_mau,
       p.so_buong_can_mau,
       p.tong_can_nang_mau,
       p.id_ky_thuat
FROM public.fp_farm_dgdv p
LEFT JOIN public.fp_var_chi_nhanh cn ON cn.id = p.id_chi_nhanh
LEFT JOIN LATERAL (
  SELECT SUM(x.so_luong) AS so_luong, SUM(x.so_luong_huy) AS so_luong_huy
  FROM public.fp_farm_dgdv_lo l JOIN public.fp_farm_dgdv_dong x ON x.id_phieu_lo = l.id
  WHERE l.id_phieu = p.id
) d ON true
LEFT JOIN LATERAL (
  SELECT SUM(x.dut_day) AS dut_day
  FROM public.fp_farm_dgdv_lo l JOIN public.fp_farm_dgdv_lo_ngay x ON x.id_phieu_lo = l.id
  WHERE l.id_phieu = p.id
) n ON true;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- KIỂM TRA SAU KHI CHẠY:
--   SELECT column_name, data_type FROM information_schema.columns
--    WHERE table_name IN ('fp_farm_dgdv', 'v_fp_farm_dgdv_tong_chuyen') AND column_name = 'id_ky_thuat';

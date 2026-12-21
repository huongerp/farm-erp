-- =============================================================================
-- 148-dgdv-thang-day.sql — Đánh giá đầu vào: tháng × chi nhánh × dây màu (tháng theo tuần thu hoạch)
--
-- Yêu cầu: báo cáo tháng có số lượng theo từng màu dây đã thu hoạch. Tháng xếp theo TUẦN THU HOẠCH
-- của dây (`th_nam`, `th_tuan`): lấy tháng chứa Thứ Năm của tuần T2–CN (tháng có đa số ngày của tuần
-- khi tuần vắt qua 2 tháng) — cùng công thức `thangTuTuanThuHoach` ở core/tuan.ts.
-- Mỗi dòng = tháng × chi nhánh × dây (màu 1, màu 2, xé đôi, tuần thu hoạch), đã cộng mọi phiếu / lô:
--   tong_thu = Σ so_luong (gồm cả huỷ), ksc = Σ so_luong_huy.
-- Chỉ lấy dây màu (`id_mau_1 IS NOT NULL`); không gồm dòng đứt dây. View không tự gộp lại theo ngày
-- phiếu — app lọc khoảng tháng + phạm vi chi nhánh ở PostgREST như các view tổng hợp hiện có.
-- security_invoker: RLS của các bảng gốc (052 / 057) áp cho người đọc view.
--
-- Chạy lại được (CREATE OR REPLACE + REVOKE/GRANT).
-- Chạy (trước khi deploy code dùng view): bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/148-dgdv-thang-day.sql
-- =============================================================================

BEGIN;

CREATE OR REPLACE VIEW public.v_fp_farm_dgdv_thang_day
WITH (security_invoker = true) AS
SELECT to_char(public.fn_dgdv_ngay_dau_tuan_farm(c.th_nam, c.th_tuan) + 3, 'YYYY-MM') AS thang,
       p.id_chi_nhanh,
       c.id_mau_1,
       c.id_mau_2,
       c.xe_doi,
       c.th_nam,
       c.th_tuan,
       COALESCE(SUM(d.so_luong), 0)::bigint AS tong_thu,
       COALESCE(SUM(d.so_luong_huy), 0)::bigint AS ksc
FROM public.fp_farm_dgdv_lo l
JOIN public.fp_farm_dgdv p ON p.id = l.id_phieu
JOIN public.fp_farm_dgdv_dong d ON d.id_phieu_lo = l.id
JOIN public.fp_farm_dgdv_cot c ON c.id = d.id_cot
WHERE c.id_mau_1 IS NOT NULL
GROUP BY p.id_chi_nhanh, c.id_mau_1, c.id_mau_2, c.xe_doi, c.th_nam, c.th_tuan;

COMMENT ON VIEW public.v_fp_farm_dgdv_thang_day IS
  'Đánh giá đầu vào: cộng mọi phiếu / lô theo tháng (tuần thu hoạch — tháng chứa Thứ Năm của tuần T2–CN) × chi nhánh × dây màu '
  '(màu 1, màu 2, xé đôi, tuần thu hoạch) → tong_thu (gồm huỷ), ksc. Không gồm đứt dây (id_mau_1 NOT NULL)';

REVOKE ALL ON TABLE public.v_fp_farm_dgdv_thang_day FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.v_fp_farm_dgdv_thang_day TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

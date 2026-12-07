-- =============================================================================
-- 131-bcnc-nguong-85-tu-0112.sql — Thưởng vượt: ngưỡng NS sơ chế 85% chung 6 nhà từ 01/12/2026
--
-- Chị Hương 08/12/2026: «phải đạt năng suất mới được thưởng». Luật NS ≥ ngưỡng đã có, nhưng ngưỡng mỗi nhà
-- cài khác nhau (80–90%). Công chốt: 85% cho cả 6 nhà, áp từ 01/12/2026 (tháng 11 giữ ngưỡng cũ).
-- Cách làm: mỗi nhà thêm một mốc tu_ngay = 2026-12-01 (migration 130), chép đơn giá / lương giờ / hệ số
-- của mốc đang áp ngày 01/12, chỉ đổi nguong_ns_pct = 85. Mốc đã có ngày 01/12 thì chỉ đổi ngưỡng.
--
-- CHỈ chạy SAU khi frontend có migration 130 đã deploy: bản cũ đọc cài đặt bằng maybeSingle theo nhà,
-- hai mốc / nhà làm bản cũ lỗi.
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/131-bcnc-nguong-85-tu-0112.sql
-- =============================================================================

BEGIN;

-- Mốc đang áp ngày 01/12/2026 của từng nhà (tu_ngay lớn nhất ≤ 01/12).
CREATE TEMP TABLE _moc_nguon ON COMMIT DROP AS
SELECT DISTINCT ON (c.id_chi_nhanh) c.*
FROM public.fp_var_bcnc_cai_dat_thuong c
WHERE c.tu_ngay <= DATE '2026-12-01'
ORDER BY c.id_chi_nhanh, c.tu_ngay DESC;

-- Hệ số: chỉ chép khi mốc 01/12 chưa có (nguồn khác 01/12).
INSERT INTO public.fp_var_bcnc_he_so_ns (id_chi_nhanh, tu_ngay, loai_chuyen, so_nhom, he_so)
SELECT h.id_chi_nhanh, DATE '2026-12-01', h.loai_chuyen, h.so_nhom, h.he_so
FROM public.fp_var_bcnc_he_so_ns h
JOIN _moc_nguon m ON m.id_chi_nhanh = h.id_chi_nhanh AND m.tu_ngay = h.tu_ngay
WHERE m.tu_ngay <> DATE '2026-12-01';

INSERT INTO public.fp_var_bcnc_cai_dat_thuong (id_chi_nhanh, tu_ngay, don_gia_vuot, nguong_ns_pct, don_gia_gio_cong, don_gia_gio_tc)
SELECT m.id_chi_nhanh, DATE '2026-12-01', m.don_gia_vuot, 85, m.don_gia_gio_cong, m.don_gia_gio_tc
FROM _moc_nguon m
ON CONFLICT (id_chi_nhanh, tu_ngay) DO UPDATE SET nguong_ns_pct = 85, tg_cap_nhat = now();

COMMIT;

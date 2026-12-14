-- =============================================================================
-- 142-thu-hoach-huy-ngoai-dong.sql — Thu hoạch: «Huỷ ngoài đồng tháng» theo farm (yêu cầu khách 14/12/2026)
--
-- Nhập tay ở form kế hoạch tuần, ngay dưới «Dự thu tháng»: một số cho (năm, tháng, chi nhánh), dùng chung cho
-- mọi tuần của tháng. Thống kê «Theo tháng»: CL = DT − Huỷ − TT (DT chưa nhập → KH), % lệch = CL ÷ DT.
-- Logic ở features/quan-ly-nha-so-che/thu-hoach/core/stats-pivot.ts.
--
-- Bảng fp_farm_thu_hoach_thang đã có RLS / GRANT / trigger nhật ký từ migration 129 → chỉ thêm cột.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/142-thu-hoach-huy-ngoai-dong.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_farm_thu_hoach_thang
  ADD COLUMN IF NOT EXISTS huy_ngoai_dong numeric(12,2);

ALTER TABLE public.fp_farm_thu_hoach_thang
  DROP CONSTRAINT IF EXISTS fp_farm_thu_hoach_thang_huy_check;
ALTER TABLE public.fp_farm_thu_hoach_thang
  ADD CONSTRAINT fp_farm_thu_hoach_thang_huy_check CHECK (huy_ngoai_dong IS NULL OR huy_ngoai_dong >= 0);

COMMENT ON COLUMN public.fp_farm_thu_hoach_thang.huy_ngoai_dong IS
  'Số buồng huỷ ngoài đồng cả tháng (nhập tay); NULL = chưa nhập → coi như 0 khi tính chênh lệch';

COMMIT;

NOTIFY pgrst, 'reload schema';

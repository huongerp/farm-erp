-- =============================================================================
-- 149-thu-hoach-ke-hoach-nhan-su-them-cot-tong-nhan-su.sql — Thu hoạch: thêm cột «Tổng nhân sự»
--
-- Bảng Kế hoạch nhân sự sơ chế theo ngày có thêm cột nhập tay «Tổng nhân sự» (tong_nhan_su),
-- hiển thị ngay sau «Nhà sơ chế». Dòng cũ mặc định 0.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/149-thu-hoach-ke-hoach-nhan-su-them-cot-tong-nhan-su.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
  ADD COLUMN IF NOT EXISTS tong_nhan_su integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fp_farm_khnssc_tong_nhan_su_check'
      AND conrelid = 'public.fp_farm_ke_hoach_nhan_su_so_che'::regclass
  ) THEN
    ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
      ADD CONSTRAINT fp_farm_khnssc_tong_nhan_su_check CHECK (tong_nhan_su >= 0);
  END IF;
END
$$;

COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.tong_nhan_su IS
  'Tổng nhân sự (nhập tay, migration 149)';

COMMIT;

NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- 146-thu-hoach-ke-hoach-nhan-su-them-cot-ns-kho.sql — Thu hoạch: thêm cột «Nhân sự Kho»
--
-- Bảng Kế hoạch nhân sự sơ chế theo ngày có thêm cột nhập tay «Nhân sự Kho» (ns_kho),
-- nằm giữa «Nhân sự đảm bảo sơ chế» và «NS cần bổ sung». Dòng cũ mặc định 0.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/146-thu-hoach-ke-hoach-nhan-su-them-cot-ns-kho.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
  ADD COLUMN IF NOT EXISTS ns_kho integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fp_farm_khnssc_ns_kho_check'
      AND conrelid = 'public.fp_farm_ke_hoach_nhan_su_so_che'::regclass
  ) THEN
    ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
      ADD CONSTRAINT fp_farm_khnssc_ns_kho_check CHECK (ns_kho >= 0);
  END IF;
END
$$;

COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.ns_kho IS
  'Nhân sự Kho (nhập tay, migration 146)';

COMMIT;

NOTIFY pgrst, 'reload schema';

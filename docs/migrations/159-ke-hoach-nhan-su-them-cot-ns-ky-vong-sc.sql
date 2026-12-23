-- =============================================================================
-- 159-ke-hoach-nhan-su-them-cot-ns-ky-vong-sc.sql — Thu hoạch: thêm cột «NS kỳ vọng SC»
--
-- Bảng Kế hoạch nhân sự sơ chế theo ngày có thêm cột nhập tay «NS kỳ vọng SC»
-- (ns_ky_vong_sc), đặt sau «NS ĐK làm việc», không tự tính (người dùng gõ tay).
-- Cập nhật trigger ghi người nhập / khoá dòng đã chốt và quyền ghi cột mới.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/159-ke-hoach-nhan-su-them-cot-ns-ky-vong-sc.sql
-- =============================================================================
BEGIN;

ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
  ADD COLUMN IF NOT EXISTS ns_ky_vong_sc integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fp_farm_khnssc_ns_ky_vong_sc_check'
      AND conrelid = 'public.fp_farm_ke_hoach_nhan_su_so_che'::regclass
  ) THEN
    ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
      ADD CONSTRAINT fp_farm_khnssc_ns_ky_vong_sc_check CHECK (ns_ky_vong_sc >= 0);
  END IF;
END
$$;

COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.ns_ky_vong_sc IS
  'Nhân sự kỳ vọng sơ chế (nhập tay, migration 159)';

CREATE OR REPLACE FUNCTION public.fn_khns_nhap_va_khoa() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.tg_chot IS NOT NULL THEN
      RAISE EXCEPTION 'Kế hoạch nhân sự % ngày % đã chốt, không xoá được.',
        COALESCE(OLD.ten_chi_nhanh, ''), to_char(OLD.ngay, 'DD/MM/YYYY') USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF (NEW.ngay, NEW.id_chi_nhanh, NEW.tong_nhan_su, NEW.ns_dk_lam_viec, NEW.ns_ky_vong_sc,
        NEW.ns_dam_bao_so_che, NEW.ns_kho,
        NEW.ns_can_bo_sung, NEW.ns_du, NEW.tang_cuong_nsc, NEW.tang_cuong_lo, NEW.ghi_chu)
       IS NOT DISTINCT FROM
       (OLD.ngay, OLD.id_chi_nhanh, OLD.tong_nhan_su, OLD.ns_dk_lam_viec, OLD.ns_ky_vong_sc,
        OLD.ns_dam_bao_so_che, OLD.ns_kho,
        OLD.ns_can_bo_sung, OLD.ns_du, OLD.tang_cuong_nsc, OLD.tang_cuong_lo, OLD.ghi_chu) THEN
      RETURN NEW;
    END IF;
    IF OLD.tg_chot IS NOT NULL THEN
      RAISE EXCEPTION 'Kế hoạch nhân sự % ngày % đã chốt. Cần sửa thì nhờ người chốt mở lại.',
        COALESCE(OLD.ten_chi_nhanh, ''), to_char(OLD.ngay, 'DD/MM/YYYY') USING ERRCODE = 'P0001';
    END IF;
  END IF;

  NEW.id_nguoi_nhap := public.nhan_vien_hien_tai_id();
  NEW.tg_nhap := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_khns_nhap_va_khoa() FROM PUBLIC, anon;

GRANT INSERT (ngay, id_chi_nhanh, ten_chi_nhanh, tong_nhan_su, ns_dk_lam_viec, ns_ky_vong_sc, ns_dam_bao_so_che,
              ns_kho, ns_can_bo_sung, ns_du, tang_cuong_nsc, tang_cuong_lo, ghi_chu),
      UPDATE (ngay, id_chi_nhanh, ten_chi_nhanh, tong_nhan_su, ns_dk_lam_viec, ns_ky_vong_sc, ns_dam_bao_so_che,
              ns_kho, ns_can_bo_sung, ns_du, tang_cuong_nsc, tang_cuong_lo, ghi_chu)
  ON TABLE public.fp_farm_ke_hoach_nhan_su_so_che TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

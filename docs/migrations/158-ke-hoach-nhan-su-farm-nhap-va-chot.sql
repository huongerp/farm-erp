-- =============================================================================
-- 158-ke-hoach-nhan-su-farm-nhap-va-chot.sql — Kế hoạch nhân sự sơ chế: farm tự nhập, quản lý chốt
--
-- Yêu cầu khách 22/12/2026: quản lý từng farm tự nhập số hằng ngày, Quản lý điều hành kiểm tra rồi chốt.
--
-- • Module quyền riêng 'quan-ly-nha-so-che/ke-hoach-nhan-su' (trước dùng chung với Thu hoạch: mở quyền nhập
--   bảng này là mở luôn quyền sửa kế hoạch thu hoạch tuần). Duyệt = chốt / mở chốt.
-- • Ghi: có create/update VÀ dòng thuộc chi nhánh của người đó; admin/all ghi mọi chi nhánh.
-- • Chốt theo từng dòng (ngày, chi nhánh): đã chốt thì không sửa số / ghi chú, không xoá. Bốn cột
--   id_nguoi_nhap, tg_nhap (trigger ghi), nguoi_chot, tg_chot (RPC ghi) không GRANT ghi cho authenticated.
-- • TC-HC FARM (chức vụ 23) chỉ gán Farm fp1/fp2/fp3 → gán thêm NSC tương ứng để thấy dòng mà nhập.
--
-- Tương thích frontend cũ (chạy trước khi deploy được).
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/158-ke-hoach-nhan-su-farm-nhap-va-chot.sql
-- =============================================================================
BEGIN;

-- 1) Cột mới + điền người nhập cho dữ liệu cũ (tắt trigger để không đổi tg_cap_nhat, không sinh nhật ký).
ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
  ADD COLUMN IF NOT EXISTS id_nguoi_nhap bigint
    CONSTRAINT fp_farm_khnssc_nguoi_nhap_fkey REFERENCES public.fp_var_nhan_vien(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tg_nhap timestamptz,
  ADD COLUMN IF NOT EXISTS nguoi_chot bigint
    CONSTRAINT fp_farm_khnssc_nguoi_chot_fkey REFERENCES public.fp_var_nhan_vien(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tg_chot timestamptz;

COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.id_nguoi_nhap IS 'Người sửa số / ghi chú gần nhất (trigger ghi)';
COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.tg_nhap IS 'Lúc sửa số / ghi chú gần nhất (trigger ghi); RPC chốt đối chiếu cột này';
COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.nguoi_chot IS 'Người chốt (rpc_khns_chot)';
COMMENT ON COLUMN public.fp_farm_ke_hoach_nhan_su_so_che.tg_chot IS 'Có giá trị = dòng đã chốt, khoá sửa / xoá';

ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che DISABLE TRIGGER USER;
UPDATE public.fp_farm_ke_hoach_nhan_su_so_che
   SET id_nguoi_nhap = id_nguoi_tao, tg_nhap = tg_cap_nhat
 WHERE tg_nhap IS NULL;
ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che ENABLE TRIGGER USER;

ALTER TABLE public.fp_farm_ke_hoach_nhan_su_so_che
  ALTER COLUMN tg_nhap SET DEFAULT now(),
  ALTER COLUMN tg_nhap SET NOT NULL;

-- 2) Trigger: ghi người nhập + khoá dòng đã chốt.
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
    IF (NEW.ngay, NEW.id_chi_nhanh, NEW.tong_nhan_su, NEW.ns_dk_lam_viec, NEW.ns_dam_bao_so_che, NEW.ns_kho,
        NEW.ns_can_bo_sung, NEW.ns_du, NEW.tang_cuong_nsc, NEW.tang_cuong_lo, NEW.ghi_chu)
       IS NOT DISTINCT FROM
       (OLD.ngay, OLD.id_chi_nhanh, OLD.tong_nhan_su, OLD.ns_dk_lam_viec, OLD.ns_dam_bao_so_che, OLD.ns_kho,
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

CREATE OR REPLACE TRIGGER trg_khns_nhap_va_khoa BEFORE INSERT OR UPDATE OR DELETE
  ON public.fp_farm_ke_hoach_nhan_su_so_che
  FOR EACH ROW EXECUTE FUNCTION public.fn_khns_nhap_va_khoa();

-- 3) Quyền theo hành động + chi nhánh.
CREATE OR REPLACE FUNCTION public.fn_khns_duoc_ghi(p_id_chi_nhanh bigint, p_actions text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/ke-hoach-nhan-su', ARRAY['admin', 'all'])
      OR (public.fn_co_quyen_module('quan-ly-nha-so-che/ke-hoach-nhan-su', p_actions)
          AND EXISTS (SELECT 1 FROM public.fp_var_nhan_vien nv
                       WHERE nv.id = public.nhan_vien_hien_tai_id()
                         AND p_id_chi_nhanh::text = ANY (COALESCE(nv.chi_nhanh_ids, '{}'::text[]))));
$$;
COMMENT ON FUNCTION public.fn_khns_duoc_ghi(bigint, text[]) IS
  'Kế hoạch nhân sự sơ chế: admin/all mọi chi nhánh; quyền khác chỉ chi nhánh của mình (migration 158)';
REVOKE ALL ON FUNCTION public.fn_khns_duoc_ghi(bigint, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_khns_duoc_ghi(bigint, text[]) TO authenticated;

DROP POLICY IF EXISTS fp_farm_khnssc_insert_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che;
DROP POLICY IF EXISTS fp_farm_khnssc_update_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che;
DROP POLICY IF EXISTS fp_farm_khnssc_delete_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che;
-- INSERT nhận cả 'update': app lưu bằng upsert, Postgres xét policy INSERT cả khi dòng đã có.
CREATE POLICY fp_farm_khnssc_insert_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che FOR INSERT TO authenticated
  WITH CHECK (public.fn_khns_duoc_ghi(id_chi_nhanh, ARRAY['create', 'update']));
CREATE POLICY fp_farm_khnssc_update_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che FOR UPDATE TO authenticated
  USING (public.fn_khns_duoc_ghi(id_chi_nhanh, ARRAY['create', 'update']))
  WITH CHECK (public.fn_khns_duoc_ghi(id_chi_nhanh, ARRAY['create', 'update']));
CREATE POLICY fp_farm_khnssc_delete_quyen ON public.fp_farm_ke_hoach_nhan_su_so_che FOR DELETE TO authenticated
  USING (public.fn_khns_duoc_ghi(id_chi_nhanh, ARRAY['delete']));

REVOKE INSERT, UPDATE ON TABLE public.fp_farm_ke_hoach_nhan_su_so_che FROM authenticated;
GRANT INSERT (ngay, id_chi_nhanh, ten_chi_nhanh, tong_nhan_su, ns_dk_lam_viec, ns_dam_bao_so_che, ns_kho,
              ns_can_bo_sung, ns_du, tang_cuong_nsc, tang_cuong_lo, ghi_chu),
      UPDATE (ngay, id_chi_nhanh, ten_chi_nhanh, tong_nhan_su, ns_dk_lam_viec, ns_dam_bao_so_che, ns_kho,
              ns_can_bo_sung, ns_du, tang_cuong_nsc, tang_cuong_lo, ghi_chu)
  ON TABLE public.fp_farm_ke_hoach_nhan_su_so_che TO authenticated;

-- 4) Chốt / mở chốt.
CREATE OR REPLACE FUNCTION public.rpc_khns_chot(p_ngay date, p_dong jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  e jsonb;
  v_cn bigint;
  v_row public.fp_farm_ke_hoach_nhan_su_so_che;
  v_so integer := 0;
BEGIN
  IF p_ngay IS NULL OR p_dong IS NULL OR jsonb_typeof(p_dong) <> 'array' OR jsonb_array_length(p_dong) = 0 THEN
    RAISE EXCEPTION 'Dữ liệu chốt không hợp lệ.' USING ERRCODE = 'P0001';
  END IF;

  FOR e IN SELECT value FROM jsonb_array_elements(p_dong) ORDER BY (value ->> 'id_chi_nhanh')::bigint LOOP
    v_cn := (e ->> 'id_chi_nhanh')::bigint;
    IF NOT public.fn_khns_duoc_ghi(v_cn, ARRAY['approve']) THEN
      RAISE EXCEPTION 'Bạn không có quyền chốt kế hoạch nhân sự của nhà sơ chế này.' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_row FROM public.fp_farm_ke_hoach_nhan_su_so_che
     WHERE ngay = p_ngay AND id_chi_nhanh = v_cn FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Có nhà sơ chế chưa nhập số nên chưa chốt được.' USING ERRCODE = 'P0001';
    END IF;
    CONTINUE WHEN v_row.tg_chot IS NOT NULL;
    -- Farm sửa sau khi người chốt mở màn hình → số đang thấy không còn đúng.
    IF v_row.tg_nhap IS DISTINCT FROM (e ->> 'tg_nhap')::timestamptz THEN
      RAISE EXCEPTION '% vừa sửa số. Bảng đã tải lại, kiểm tra rồi chốt lại.', COALESCE(v_row.ten_chi_nhanh, 'Nhà sơ chế')
        USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.fp_farm_ke_hoach_nhan_su_so_che
       SET nguoi_chot = public.nhan_vien_hien_tai_id(), tg_chot = now()
     WHERE id = v_row.id;
    v_so := v_so + 1;
  END LOOP;
  RETURN v_so;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_khns_mo_chot(p_ngay date, p_id_chi_nhanh bigint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NOT public.fn_khns_duoc_ghi(p_id_chi_nhanh, ARRAY['approve']) THEN
    RAISE EXCEPTION 'Bạn không có quyền mở chốt kế hoạch nhân sự của nhà sơ chế này.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.fp_farm_ke_hoach_nhan_su_so_che
     SET nguoi_chot = NULL, tg_chot = NULL
   WHERE ngay = p_ngay AND id_chi_nhanh = p_id_chi_nhanh AND tg_chot IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_khns_chot(date, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_khns_mo_chot(date, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_khns_chot(date, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_khns_mo_chot(date, bigint) TO authenticated;

-- 5) Quyền ban đầu. 6 = QL-NSC, 23 = TC-HC FARM (nhập); 1 = Tổng Giám Đốc, 17 = Quản lý điều hành (chốt).
INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions) VALUES
  (6,  'quan-ly-nha-so-che/ke-hoach-nhan-su', ARRAY['view', 'create', 'update']),
  (23, 'quan-ly-nha-so-che/ke-hoach-nhan-su', ARRAY['view', 'create', 'update']),
  (1,  'quan-ly-nha-so-che/ke-hoach-nhan-su', ARRAY['view', 'create', 'update', 'delete', 'approve', 'admin', 'all']),
  (17, 'quan-ly-nha-so-che/ke-hoach-nhan-su', ARRAY['view', 'create', 'update', 'delete', 'approve', 'admin', 'all'])
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;
-- Chức vụ khác giữ mức đang có ở Thu hoạch.
INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
SELECT chuc_vu_id, 'quan-ly-nha-so-che/ke-hoach-nhan-su', actions
  FROM public.fp_var_phan_quyen
 WHERE module_id = 'quan-ly-nha-so-che/thu-hoach' AND cardinality(actions) > 0
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;

-- 6) TC-HC FARM: Farm fp1/fp2/fp3 → thêm NSC fp1/fp2/fp3 (ten_chi_nhanh do trigger đồng bộ).
UPDATE public.fp_var_nhan_vien nv
   SET chi_nhanh_ids = nv.chi_nhanh_ids || nsc.id::text
  FROM (VALUES ('FP1', 'NSCFP1'), ('FP2', 'NSCFP2'), ('FP3', 'NSCFP3')) AS m(ma_farm, ma_nsc)
  JOIN public.fp_var_chi_nhanh farm ON farm.ma_chi_nhanh = m.ma_farm
  JOIN public.fp_var_chi_nhanh nsc ON nsc.ma_chi_nhanh = m.ma_nsc
 WHERE nv.chuc_vu_id = 23
   AND farm.id::text = ANY (nv.chi_nhanh_ids)
   AND NOT nsc.id::text = ANY (nv.chi_nhanh_ids);

COMMIT;

NOTIFY pgrst, 'reload schema';

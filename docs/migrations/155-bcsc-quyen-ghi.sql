-- =============================================================================
-- 155-bcsc-quyen-ghi.sql — Báo cáo sơ chế: chặn ghi phiếu / KPI thưởng / phẩm cấp ở tầng DB
--
-- Trước đây INSERT/UPDATE/DELETE là USING (true) → tài khoản nào đăng nhập cũng gọi thẳng PostgREST
-- sửa được tiền thưởng. Nay khớp tầng app (core/permissions.ts, use-bao-cao-so-che-permissions.ts):
--   - admin / all trên module, cấp bậc 1, chức vụ tt = 1, super admin → ghi mọi phiếu, kể cả đã khoá;
--   - quyền thường → chỉ phiếu MÌNH TẠO và CHƯA KHOÁ: thêm cần create, sửa cần update, xoá cần delete;
--     khoá / mở khoá chỉ quản trị (WITH CHECK buộc phiếu vẫn 'mo' và vẫn của mình).
-- Dòng con (kpi, pham_cap): form sửa = xoá hết rồi thêm lại → xoá/sửa dòng con cần update, thêm cần
-- create hoặc update. Xoá phiếu → dòng con xoá theo FK CASCADE, không qua RLS.
-- Tính lại thưởng của super admin là upsert (cần cả INSERT + UPDATE): fn_co_quyen_module đã bao super admin.
-- Hàm đồng bộ từ trigger (118, 120 …) là SECURITY DEFINER của chủ bảng → không bị RLS chặn.
-- SELECT giữ nguyên (thống kê, nhân công, tăng ca, thu hoạch đều đọc các bảng này).
-- Idempotent.
--
-- Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/155-bcsc-quyen-ghi.sql
-- =============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_bcsc_phieu_cua_minh_dang_mo(p_id_bao_cao bigint)
    RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.fp_farm_bao_cao_so_che p
    WHERE p.id = p_id_bao_cao
      AND p.trang_thai = 'mo'
      AND p.id_nguoi_tao = public.nhan_vien_hien_tai_id()
  );
$$;
COMMENT ON FUNCTION public.fn_bcsc_phieu_cua_minh_dang_mo(bigint) IS
  'true khi phiếu báo cáo sơ chế do nhân viên hiện tại tạo và chưa khoá — dùng cho RLS dòng con';
REVOKE ALL ON FUNCTION public.fn_bcsc_phieu_cua_minh_dang_mo(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_bcsc_phieu_cua_minh_dang_mo(bigint) TO authenticated;

-- fp_farm_bao_cao_so_che
DROP POLICY IF EXISTS fp_farm_bcsc_insert_auth ON public.fp_farm_bao_cao_so_che;
DROP POLICY IF EXISTS fp_farm_bcsc_insert_quyen ON public.fp_farm_bao_cao_so_che;
DROP POLICY IF EXISTS fp_farm_bcsc_update_auth ON public.fp_farm_bao_cao_so_che;
DROP POLICY IF EXISTS fp_farm_bcsc_update_quyen ON public.fp_farm_bao_cao_so_che;
DROP POLICY IF EXISTS fp_farm_bcsc_delete_auth ON public.fp_farm_bao_cao_so_che;
DROP POLICY IF EXISTS fp_farm_bcsc_delete_quyen ON public.fp_farm_bao_cao_so_che;
CREATE POLICY fp_farm_bcsc_insert_quyen ON public.fp_farm_bao_cao_so_che FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['create']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );
CREATE POLICY fp_farm_bcsc_update_quyen ON public.fp_farm_bao_cao_so_che FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );
CREATE POLICY fp_farm_bcsc_delete_quyen ON public.fp_farm_bao_cao_so_che FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['delete']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );

-- fp_farm_bao_cao_so_che_kpi
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_insert_auth ON public.fp_farm_bao_cao_so_che_kpi;
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_insert_quyen ON public.fp_farm_bao_cao_so_che_kpi;
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_update_auth ON public.fp_farm_bao_cao_so_che_kpi;
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_update_quyen ON public.fp_farm_bao_cao_so_che_kpi;
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_delete_auth ON public.fp_farm_bao_cao_so_che_kpi;
DROP POLICY IF EXISTS fp_farm_bcsc_kpi_delete_quyen ON public.fp_farm_bao_cao_so_che_kpi;
CREATE POLICY fp_farm_bcsc_kpi_insert_quyen ON public.fp_farm_bao_cao_so_che_kpi FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['create', 'update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );
CREATE POLICY fp_farm_bcsc_kpi_update_quyen ON public.fp_farm_bao_cao_so_che_kpi FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );
CREATE POLICY fp_farm_bcsc_kpi_delete_quyen ON public.fp_farm_bao_cao_so_che_kpi FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );

-- fp_farm_bao_cao_so_che_pham_cap
DROP POLICY IF EXISTS fp_farm_bcsc_pc_insert_auth ON public.fp_farm_bao_cao_so_che_pham_cap;
DROP POLICY IF EXISTS fp_farm_bcsc_pc_insert_quyen ON public.fp_farm_bao_cao_so_che_pham_cap;
DROP POLICY IF EXISTS fp_farm_bcsc_pc_update_auth ON public.fp_farm_bao_cao_so_che_pham_cap;
DROP POLICY IF EXISTS fp_farm_bcsc_pc_update_quyen ON public.fp_farm_bao_cao_so_che_pham_cap;
DROP POLICY IF EXISTS fp_farm_bcsc_pc_delete_auth ON public.fp_farm_bao_cao_so_che_pham_cap;
DROP POLICY IF EXISTS fp_farm_bcsc_pc_delete_quyen ON public.fp_farm_bao_cao_so_che_pham_cap;
CREATE POLICY fp_farm_bcsc_pc_insert_quyen ON public.fp_farm_bao_cao_so_che_pham_cap FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['create', 'update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );
CREATE POLICY fp_farm_bcsc_pc_update_quyen ON public.fp_farm_bao_cao_so_che_pham_cap FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );
CREATE POLICY fp_farm_bcsc_pc_delete_quyen ON public.fp_farm_bao_cao_so_che_pham_cap FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );

COMMIT;

NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- 156-bcsc-ct-quyen-ghi.sql — Báo cáo sơ chế: chặn ghi bảng số liệu buồng (_ct) ở tầng DB
--
-- Tiếp migration 155, cùng luật dòng con: admin / all, cấp bậc 1, super admin ghi mọi phiếu; quyền thường
-- chỉ ghi dòng của phiếu MÌNH TẠO và CHƯA KHOÁ (thêm cần create hoặc update; sửa / xoá cần update vì form
-- sửa = xoá hết rồi thêm lại). Các hàm đồng bộ (Đánh giá đầu vào, GSCL, nối tồn, tồn cuối) là SECURITY
-- DEFINER của chủ bảng → không bị RLS chặn. SELECT giữ nguyên. Idempotent.
--
-- Chạy sau 155: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/156-bcsc-ct-quyen-ghi.sql
-- =============================================================================
BEGIN;

DROP POLICY IF EXISTS fp_farm_bcsc_ct_insert_auth ON public.fp_farm_bao_cao_so_che_ct;
DROP POLICY IF EXISTS fp_farm_bcsc_ct_insert_quyen ON public.fp_farm_bao_cao_so_che_ct;
DROP POLICY IF EXISTS fp_farm_bcsc_ct_update_auth ON public.fp_farm_bao_cao_so_che_ct;
DROP POLICY IF EXISTS fp_farm_bcsc_ct_update_quyen ON public.fp_farm_bao_cao_so_che_ct;
DROP POLICY IF EXISTS fp_farm_bcsc_ct_delete_auth ON public.fp_farm_bao_cao_so_che_ct;
DROP POLICY IF EXISTS fp_farm_bcsc_ct_delete_quyen ON public.fp_farm_bao_cao_so_che_ct;

CREATE POLICY fp_farm_bcsc_ct_insert_quyen ON public.fp_farm_bao_cao_so_che_ct FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['create', 'update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );
CREATE POLICY fp_farm_bcsc_ct_update_quyen ON public.fp_farm_bao_cao_so_che_ct FOR UPDATE TO authenticated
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
CREATE POLICY fp_farm_bcsc_ct_delete_quyen ON public.fp_farm_bao_cao_so_che_ct FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/bao-cao-so-che', ARRAY['update']))
        AND public.fn_bcsc_phieu_cua_minh_dang_mo(id_bao_cao))
  );

COMMIT;

NOTIFY pgrst, 'reload schema';

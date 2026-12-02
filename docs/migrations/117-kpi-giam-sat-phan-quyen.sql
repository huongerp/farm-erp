-- =============================================================================
-- 117-kpi-giam-sat-phan-quyen.sql — Gán quyền ban đầu cho module KPI giám sát
--
-- Tối thiểu: chức vụ nào đang có quyền trên quan-ly-nha-so-che/bao-cao-so-che thì được 'view'
-- (giám sát chỉ thấy KPI của mình). Quản lý NSC cần ghi nhật ký lỗi / phân công → cấp thêm
-- create/update trên trang Phân quyền. Chốt / mở chốt: chỉ super admin (không qua bảng này).
-- Cấp bậc 1 và super admin đã toàn quyền qua fn_co_quyen_module.
-- ON CONFLICT DO NOTHING: chạy lại không đè quyền đã chỉnh trên giao diện.
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/117-kpi-giam-sat-phan-quyen.sql
-- =============================================================================
BEGIN;

INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
SELECT g.chuc_vu_id, 'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view']
  FROM public.fp_var_phan_quyen g
 WHERE g.module_id = 'quan-ly-nha-so-che/bao-cao-so-che'
   AND cardinality(g.actions) > 0
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;

COMMIT;

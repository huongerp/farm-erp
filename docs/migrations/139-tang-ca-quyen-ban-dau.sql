-- 139: Quyền ban đầu cho module Tăng ca ('quan-ly-nha-so-che/tang-ca', migration 138 chưa seed).
-- Theo khuôn KPI Audit (migration 137): TGĐ + Quản lý điều hành (Phòng Admin) toàn quyền.
-- Duyệt = chốt tháng (rpc_tang_ca_chot_thang), admin/all = mở chốt. Chức vụ khác cấp trên trang Phân quyền.
BEGIN;

INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
VALUES
  (1,  'quan-ly-nha-so-che/tang-ca', ARRAY['view', 'create', 'update', 'delete', 'approve', 'admin', 'all']),
  (17, 'quan-ly-nha-so-che/tang-ca', ARRAY['view', 'create', 'update', 'delete', 'approve', 'admin', 'all'])
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;

COMMIT;

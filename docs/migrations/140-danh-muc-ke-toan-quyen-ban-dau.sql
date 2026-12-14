-- 140: Quyền ban đầu cho module Danh mục kế toán ('kho-van/danh-muc-ke-toan', migration 106 chưa seed).
-- TGĐ + Quản lý điều hành (Phòng Admin) toàn quyền, cùng mức với Danh mục hàng hoá.
-- Ai đăng nhập cũng đọc được bảng (RLS migration 106); thêm/sửa theo quyền module, xoá hẳn chỉ quản trị.
-- Chức vụ khác (kế toán, mua hàng) cấp trên trang Phân quyền.
BEGIN;

INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
VALUES
  (1,  'kho-van/danh-muc-ke-toan', ARRAY['view', 'create', 'update', 'delete', 'admin', 'all']),
  (17, 'kho-van/danh-muc-ke-toan', ARRAY['view', 'create', 'update', 'delete', 'admin', 'all'])
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;

COMMIT;

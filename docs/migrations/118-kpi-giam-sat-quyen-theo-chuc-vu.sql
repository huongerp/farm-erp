-- =============================================================================
-- 118-kpi-giam-sat-quyen-theo-chuc-vu.sql — Cấp quyền KPI giám sát theo vai trò (Công yêu cầu 02/12/2026)
--
-- Thay bản gán tạm ở 117 (mọi chức vụ có Báo cáo sơ chế đều được 'view'). Nhắc lại luật module:
--   - «Cấp cao» (update / approve / admin / all) xem KPI của MỌI giám sát; chỉ 'view' → chỉ KPI của mình.
--   - Chốt / mở chốt: chỉ super admin (không qua bảng này). Cài đặt: admin/all.
--   - 'approve' ở module này = được xem toàn bộ, không ghi gì (dùng cho Nhân sự tính thưởng).
-- ID chức vụ lấy từ DB thật ngày 02/12/2026 (fp_var_chuc_vu); chức vụ không nhắc tới thì không có quyền.
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/118-kpi-giam-sat-quyen-theo-chuc-vu.sql
-- =============================================================================
BEGIN;

DELETE FROM public.fp_var_phan_quyen
 WHERE module_id = 'quan-ly-nha-so-che/kpi-giam-sat'
   AND chuc_vu_id NOT IN (1, 17, 2, 19, 6, 20, 14);

INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
VALUES
  (1,  'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'create', 'update', 'delete', 'admin', 'all']), -- Tổng Giám Đốc
  (17, 'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'create', 'update', 'delete', 'admin', 'all']), -- Quản lý điều hành (Phòng Admin)
  (2,  'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'create', 'update', 'delete']),                 -- Trưởng nhóm điều hành (Phòng Admin)
  (19, 'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'create']),                                     -- QA NSC: ghi nhật ký lỗi
  (6,  'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'create']),                                     -- QC điều hành: ghi nhật ký lỗi
  (20, 'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view']),                                               -- Giám sát điều hành: KPI của mình
  (14, 'quan-ly-nha-so-che/kpi-giam-sat', ARRAY['view', 'approve'])                                     -- QL bộ phận Nhân sự: xem tất cả
ON CONFLICT (chuc_vu_id, module_id) DO UPDATE SET actions = EXCLUDED.actions;

COMMIT;

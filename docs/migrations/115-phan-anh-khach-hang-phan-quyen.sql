-- =============================================================================
-- 115-phan-anh-khach-hang-phan-quyen.sql — Gán quyền ban đầu cho module Theo dõi phản ánh khách hàng
--
-- Quy tắc (Công yêu cầu 30/11/2026 «gán giống các module khác»):
--   - Quyền cơ bản: chép đúng actions của quan-ly-nha-so-che/giam-sat-chat-luong (cùng nhóm Chất lượng)
--     cho từng chức vụ.
--   - Thêm 'approve' (chốt bồi thường / hoàn tất vụ) cho chức vụ đang có 'approve' ở
--     quan-ly-nha-so-che/de-xuat-mua-hang (module duyệt sẵn có của Nhà sơ chế).
-- ON CONFLICT DO NOTHING: chạy lại không đè quyền đã chỉnh trên giao diện Phân quyền.
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/115-phan-anh-khach-hang-phan-quyen.sql
-- =============================================================================
BEGIN;

INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
SELECT g.chuc_vu_id,
       'quan-ly-nha-so-che/phan-anh-khach-hang',
       CASE WHEN 'approve' = ANY (COALESCE(d.actions, ARRAY[]::text[])) AND NOT ('approve' = ANY (g.actions))
            THEN g.actions || ARRAY['approve']
            ELSE g.actions END
  FROM public.fp_var_phan_quyen g
  LEFT JOIN public.fp_var_phan_quyen d
    ON d.chuc_vu_id = g.chuc_vu_id AND d.module_id = 'quan-ly-nha-so-che/de-xuat-mua-hang'
 WHERE g.module_id = 'quan-ly-nha-so-che/giam-sat-chat-luong'
ON CONFLICT (chuc_vu_id, module_id) DO NOTHING;

COMMIT;

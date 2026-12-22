-- =============================================================================
-- 157-du-bao-gscl-quyen-ghi.sql — Chặn ghi Dự báo SL đóng thùng và Giám sát chất lượng ở tầng DB
--
-- Trước: 3 bảng cho mọi tài khoản đăng nhập ghi (USING true). Hai bảng này là nguồn KPI Báo cáo sơ chế
-- (tỷ lệ thu hồi, % lỗi QC) nên siết tiếp sau 155, 156. Luật khớp tầng app của TỪNG module:
--
-- • Dự báo (core/permissions.ts): admin / all ghi mọi phiếu; quyền thường chỉ phiếu MÌNH TẠO và CHƯA KHOÁ.
-- • Giám sát chất lượng (core/trang-thai.ts): quyền update kiểm / sửa / nộp / xuất phiếu của MỌI người (cả nhóm QC
--   cùng kiểm); phiếu đã nộp / xuất do trigger fn_farm_gscl_khoa_* chặn như cũ. Xoá: quyền delete, phiếu chưa nộp
--   và chưa kiểm thùng nào; admin / all xoá mọi phiếu. Thùng mẫu do trigger sinh theo quyền người lưu
--   (fn_farm_gscl_dong_bo_thung không SECURITY DEFINER) → người chỉ có create vẫn thêm được thùng cho phiếu
--   mình vừa tạo; xoá thùng cần update (giảm số thùng mẫu).
--
-- Cấp bậc 1 / super admin nằm sẵn trong fn_co_quyen_module. Hàm đồng bộ là SECURITY DEFINER của chủ bảng →
-- không bị chặn. SELECT giữ nguyên. Idempotent.
-- Chạy sau 156: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/157-du-bao-gscl-quyen-ghi.sql
-- =============================================================================
BEGIN;

-- ── Dự báo SL đóng thùng ─────────────────────────────────────────────
DROP POLICY IF EXISTS fp_farm_dbdt_insert_auth ON public.fp_farm_du_bao_sl_dong_thung;
DROP POLICY IF EXISTS fp_farm_dbdt_insert_quyen ON public.fp_farm_du_bao_sl_dong_thung;
DROP POLICY IF EXISTS fp_farm_dbdt_update_auth ON public.fp_farm_du_bao_sl_dong_thung;
DROP POLICY IF EXISTS fp_farm_dbdt_update_quyen ON public.fp_farm_du_bao_sl_dong_thung;
DROP POLICY IF EXISTS fp_farm_dbdt_delete_auth ON public.fp_farm_du_bao_sl_dong_thung;
DROP POLICY IF EXISTS fp_farm_dbdt_delete_quyen ON public.fp_farm_du_bao_sl_dong_thung;
CREATE POLICY fp_farm_dbdt_insert_quyen ON public.fp_farm_du_bao_sl_dong_thung FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['create']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );
CREATE POLICY fp_farm_dbdt_update_quyen ON public.fp_farm_du_bao_sl_dong_thung FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['update']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['update']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );
CREATE POLICY fp_farm_dbdt_delete_quyen ON public.fp_farm_du_bao_sl_dong_thung FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/du-bao-sl-dong-thung', ARRAY['delete']))
        AND trang_thai = 'mo' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );

-- ── Giám sát chất lượng: phiếu ───────────────────────────────────────
DROP POLICY IF EXISTS fp_farm_gscl_insert_auth ON public.fp_farm_giam_sat_chat_luong;
DROP POLICY IF EXISTS fp_farm_gscl_insert_quyen ON public.fp_farm_giam_sat_chat_luong;
DROP POLICY IF EXISTS fp_farm_gscl_update_auth ON public.fp_farm_giam_sat_chat_luong;
DROP POLICY IF EXISTS fp_farm_gscl_update_quyen ON public.fp_farm_giam_sat_chat_luong;
DROP POLICY IF EXISTS fp_farm_gscl_delete_auth ON public.fp_farm_giam_sat_chat_luong;
DROP POLICY IF EXISTS fp_farm_gscl_delete_quyen ON public.fp_farm_giam_sat_chat_luong;
CREATE POLICY fp_farm_gscl_insert_quyen ON public.fp_farm_giam_sat_chat_luong FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['create']))
        AND trang_thai = 'dang_kiem' AND id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id()))
  );
CREATE POLICY fp_farm_gscl_update_quyen ON public.fp_farm_giam_sat_chat_luong FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
  );
CREATE POLICY fp_farm_gscl_delete_quyen ON public.fp_farm_giam_sat_chat_luong FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['delete']))
        AND trang_thai NOT IN ('da_nop', 'da_xuat')
        AND NOT EXISTS (SELECT 1 FROM public.fp_farm_giam_sat_chat_luong_ct ct
                         WHERE ct.id_phieu = fp_farm_giam_sat_chat_luong.id AND ct.da_kiem))
  );

-- ── Giám sát chất lượng: thùng mẫu ───────────────────────────────────
DROP POLICY IF EXISTS fp_farm_gscl_ct_insert_auth ON public.fp_farm_giam_sat_chat_luong_ct;
DROP POLICY IF EXISTS fp_farm_gscl_ct_insert_quyen ON public.fp_farm_giam_sat_chat_luong_ct;
DROP POLICY IF EXISTS fp_farm_gscl_ct_update_auth ON public.fp_farm_giam_sat_chat_luong_ct;
DROP POLICY IF EXISTS fp_farm_gscl_ct_update_quyen ON public.fp_farm_giam_sat_chat_luong_ct;
DROP POLICY IF EXISTS fp_farm_gscl_ct_delete_auth ON public.fp_farm_giam_sat_chat_luong_ct;
DROP POLICY IF EXISTS fp_farm_gscl_ct_delete_quyen ON public.fp_farm_giam_sat_chat_luong_ct;
CREATE POLICY fp_farm_gscl_ct_insert_quyen ON public.fp_farm_giam_sat_chat_luong_ct FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
    OR ((SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['create']))
        AND EXISTS (SELECT 1 FROM public.fp_farm_giam_sat_chat_luong p
                     WHERE p.id = fp_farm_giam_sat_chat_luong_ct.id_phieu AND p.trang_thai = 'dang_kiem' AND p.id_nguoi_tao = (SELECT public.nhan_vien_hien_tai_id())))
  );
CREATE POLICY fp_farm_gscl_ct_update_quyen ON public.fp_farm_giam_sat_chat_luong_ct FOR UPDATE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
  )
  WITH CHECK (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
  );
CREATE POLICY fp_farm_gscl_ct_delete_quyen ON public.fp_farm_giam_sat_chat_luong_ct FOR DELETE TO authenticated
  USING (
    (SELECT public.fn_co_quyen_module('quan-ly-nha-so-che/giam-sat-chat-luong', ARRAY['update', 'admin', 'all']))
  );

COMMIT;

NOTIFY pgrst, 'reload schema';

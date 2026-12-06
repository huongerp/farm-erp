-- =============================================================================
-- 125-rls-ghi-dot-2-mua-hang-kho-van.sql — Chặn ghi theo quyền module (ĐỢT 2: fp_mh_*)
--
-- Tiếp migration 124. Các bảng Mua hàng / Kho vận dưới đây có policy GHI `true` → ai đăng nhập
-- cũng INSERT/UPDATE/DELETE được qua PostgREST. Nay thay bằng fn_co_quyen_module(module, actions),
-- OR giữa nhiều module ở các luồng ghi LIÊN MODULE (đã dò trong code frontend 06/12/2026):
--   - Đơn đặt hàng (canCreate) tạo phiếu nhập kho → fp_mh_phieu_kho / _chi_tiet INSERT
--     (TaoPhieuNhapTuDon → createPhieuKho).
--   - Lưu đơn đặt hàng ghi DM kế toán mặc định cho hàng hoá → fp_mh_danh_sach_hang_hoa UPDATE
--     (ghi-dm-ke-toan-hang-hoa.ts); Danh mục hàng hoá điền DM KT cho hàng chưa gắn → cũng UPDATE.
--   - Danh sách đối tác (canDelete) xoá phiếu kho liên quan → fp_mh_phieu_kho / _chi_tiet DELETE,
--     và xoá phiếu kho gỡ link điều chỉnh trên chi tiết kiểm kê → fp_mh_dot_kiem_ke_kho_chi_tiet UPDATE.
--   - Định mức tồn kho sửa ở màn Danh sách hàng hoá (code nằm trong thư mục phieu-kho).
--   - Bảo trì sửa chữa tạo/xoá phiếu xuất: UI đã đòi quyền kho-van/phieu-kho → không thêm module.
--
-- Không đổi:
--   - SELECT. Bảng nào trước dùng một policy FOR ALL `true` (đối tác, nhóm, tag, số phiếu) thì
--     tạo lại policy SELECT `true` riêng để vẫn đọc được như cũ.
--   - fp_mh_don_dat_hang / _chi_tiet: UPDATE / DELETE đã theo phạm vi người đặt (policy
--     «... trong pham vi ...»), chỉ thay INSERT.
--   - RPC SECURITY DEFINER (kiem_ke_apply_dieu_chinh_*, rpc_mh_phieu_kho_xac_nhan_nhan,
--     *_sua_trao_doi, get_next_so_*) bỏ qua RLS.
--   - Policy của service role (sheets_service, notify_service…) — chỉ xoá policy của
--     authenticated / public.
--
-- Trigger SECURITY INVOKER ghi liên module:
--   - fn_dong_bo_gia_po_sang_phieu_nhap (sửa giá dòng PO → đồng bộ giá phiếu nhập kho) ghi
--     fp_mh_phieu_kho_chi_tiet bằng quyền người sửa PO → đổi sang SECURITY DEFINER (hàm trigger,
--     không gọi được qua RPC). Các trigger cha→con cùng module (don_dat_hang, phieu_de_xuat_vat_tu,
--     phieu_kiem_ke after_update) đã được policy bảng con cho qua.
--   - remove_tag(s)_from_partners (gỡ tag khỏi đối tác khi xoá tag) → UPDATE đối tác cho cả
--     người có quyền delete.
--
-- Chạy (chỉ sau khi Công duyệt):
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/125-rls-ghi-dot-2-mua-hang-kho-van.sql
-- =============================================================================

BEGIN;

-- Biểu thức điều kiện: OR fn_co_quyen_module trên danh sách "module:action|action;module:action".
CREATE OR REPLACE FUNCTION pg_temp.dk_quyen(p_spec text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  phan text;
  mod text;
  acts text;
  ket text := '';
BEGIN
  FOREACH phan IN ARRAY string_to_array(p_spec, ';') LOOP
    mod  := split_part(phan, ':', 1);
    acts := '{' || replace(split_part(phan, ':', 2), '|', ',') || ',admin,all}';
    ket  := ket || CASE WHEN ket = '' THEN '' ELSE ' OR ' END
            || format('(SELECT public.fn_co_quyen_module(%L, %L::text[]))', mod, acts);
  END LOOP;
  RETURN ket;
END
$$;

DO $$
DECLARE
  r record;
  p record;
  so_xoa int;
  co_all boolean;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      -- bảng, INSERT, UPDATE, DELETE   (NULL = giữ nguyên policy hiện có của thao tác đó)
      -- ---- Danh mục Kho vận ----------------------------------------------------------
      ('fp_mh_danh_muc_hang_hoa',
         'kho-van/danh-muc-hang-hoa:create',
         'kho-van/danh-muc-hang-hoa:update',
         'kho-van/danh-muc-hang-hoa:delete'),
      ('fp_mh_danh_sach_hang_hoa',
         'kho-van/danh-sach-hang-hoa:create',
         'kho-van/danh-sach-hang-hoa:update;kho-van/danh-muc-hang-hoa:update;mua-hang/don-dat-hang:create|update',
         'kho-van/danh-sach-hang-hoa:delete'),
      ('fp_mh_dinh_muc_ton_kho',
         'kho-van/danh-sach-hang-hoa:create|update|delete',
         'kho-van/danh-sach-hang-hoa:create|update|delete',
         'kho-van/danh-sach-hang-hoa:create|update|delete'),
      ('fp_mh_danh_sach_kho',
         'kho-van/danh-sach-kho:create',
         'kho-van/danh-sach-kho:update',
         'kho-van/danh-sach-kho:delete'),
      ('fp_mh_danh_sach_doi_tac',
         'kho-van/danh-sach-doi-tac:create',
         'kho-van/danh-sach-doi-tac:update|delete',
         'kho-van/danh-sach-doi-tac:delete'),
      ('fp_mh_nhom_doi_tac',
         'kho-van/danh-sach-doi-tac:create|update|delete',
         'kho-van/danh-sach-doi-tac:create|update|delete',
         'kho-van/danh-sach-doi-tac:create|update|delete'),
      ('fp_mh_tag_doi_tac',
         'kho-van/danh-sach-doi-tac:create|update|delete',
         'kho-van/danh-sach-doi-tac:create|update|delete',
         'kho-van/danh-sach-doi-tac:create|update|delete'),
      -- ---- Phiếu kho -----------------------------------------------------------------
      ('fp_mh_phieu_kho',
         'kho-van/phieu-kho:create;mua-hang/don-dat-hang:create',
         'kho-van/phieu-kho:update|approve',
         'kho-van/phieu-kho:delete;kho-van/danh-sach-doi-tac:delete'),
      ('fp_mh_phieu_kho_chi_tiet',
         'kho-van/phieu-kho:create|update|delete|approve;mua-hang/don-dat-hang:create',
         'kho-van/phieu-kho:create|update|delete|approve',
         'kho-van/phieu-kho:create|update|delete|approve;kho-van/danh-sach-doi-tac:delete'),
      ('fp_mh_phieu_kho_so_phieu',
         'kho-van/phieu-kho:create|update',
         'kho-van/phieu-kho:create|update',
         'kho-van/phieu-kho:delete'),
      -- ---- Kiểm kê kho ---------------------------------------------------------------
      ('fp_mh_dot_kiem_ke_kho',
         'kho-van/kiem-ke-kho:create',
         'kho-van/kiem-ke-kho:update|approve',
         'kho-van/kiem-ke-kho:delete'),
      ('fp_mh_dot_kiem_ke_kho_kho',
         'kho-van/kiem-ke-kho:create|update|delete',
         'kho-van/kiem-ke-kho:create|update|delete',
         'kho-van/kiem-ke-kho:create|update|delete'),
      ('fp_mh_dot_kiem_ke_kho_chi_tiet',
         'kho-van/kiem-ke-kho:create|update|delete',
         'kho-van/kiem-ke-kho:create|update|delete;kho-van/phieu-kho:delete;kho-van/danh-sach-doi-tac:delete',
         'kho-van/kiem-ke-kho:create|update|delete'),
      -- Bảng cũ, frontend không còn dùng
      ('fp_mh_phieu_kiem_ke',
         'kho-van/kiem-ke-kho:create',
         'kho-van/kiem-ke-kho:update|approve',
         'kho-van/kiem-ke-kho:delete'),
      ('fp_mh_phieu_kiem_ke_chi_tiet',
         'kho-van/kiem-ke-kho:create|update|delete|approve',
         'kho-van/kiem-ke-kho:create|update|delete|approve',
         'kho-van/kiem-ke-kho:create|update|delete|approve'),
      -- ---- Mua hàng ------------------------------------------------------------------
      ('fp_mh_don_dat_hang',
         'mua-hang/don-dat-hang:create', NULL, NULL),
      ('fp_mh_don_dat_hang_chi_tiet',
         'mua-hang/don-dat-hang:create|update|approve', NULL, NULL),
      ('fp_mh_hop_dong',
         'mua-hang/quan-ly-hop-dong:create',
         'mua-hang/quan-ly-hop-dong:update|approve',
         'mua-hang/quan-ly-hop-dong:delete'),
      ('fp_mh_hop_dong_ct',
         'mua-hang/quan-ly-hop-dong:create|update|delete|approve',
         'mua-hang/quan-ly-hop-dong:create|update|delete|approve',
         'mua-hang/quan-ly-hop-dong:create|update|delete|approve'),
      ('fp_mh_phieu_de_xuat_vat_tu',
         'mua-hang/phieu-de-xuat-vat-tu:create',
         'mua-hang/phieu-de-xuat-vat-tu:update|approve',
         'mua-hang/phieu-de-xuat-vat-tu:delete'),
      ('fp_mh_phieu_de_xuat_vat_tu_chi_tiet',
         'mua-hang/phieu-de-xuat-vat-tu:create|update|delete|approve',
         'mua-hang/phieu-de-xuat-vat-tu:create|update|delete|approve',
         'mua-hang/phieu-de-xuat-vat-tu:create|update|delete|approve'),
      ('fp_mh_thanh_toan_doi_tac',
         'mua-hang/thanh-toan-doi-tac:create',
         'mua-hang/thanh-toan-doi-tac:update|approve',
         'mua-hang/thanh-toan-doi-tac:delete'),
      ('fp_mh_tien_do_mua_hang',
         'mua-hang/thiet-lap-de-xuat-vat-tu:create',
         'mua-hang/thiet-lap-de-xuat-vat-tu:update',
         'mua-hang/thiet-lap-de-xuat-vat-tu:delete'),
      ('fp_mh_trang_thai_thanh_toan_doi_tac',
         'mua-hang/thiet-lap-de-xuat-vat-tu:create',
         'mua-hang/thiet-lap-de-xuat-vat-tu:update',
         'mua-hang/thiet-lap-de-xuat-vat-tu:delete')
    ) AS v(bang, s_ins, s_upd, s_del)
  LOOP
    -- 1) Bỏ policy ghi `true` của authenticated/public (không đụng policy service role).
    so_xoa := 0;
    co_all := false;
    FOR p IN
      SELECT policyname, cmd
        FROM pg_policies
       WHERE schemaname = 'public' AND tablename = r.bang
         AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
         AND (qual = 'true' OR with_check = 'true')
         AND roles && ARRAY['authenticated', 'public']::name[]
         AND (cmd = 'ALL'
              OR (cmd = 'INSERT' AND r.s_ins IS NOT NULL)
              OR (cmd = 'UPDATE' AND r.s_upd IS NOT NULL)
              OR (cmd = 'DELETE' AND r.s_del IS NOT NULL))
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, r.bang);
      so_xoa := so_xoa + 1;
      IF p.cmd = 'ALL' THEN co_all := true; END IF;
    END LOOP;
    IF so_xoa = 0 THEN
      RAISE EXCEPTION 'Bảng % không còn policy ghi true — DB đã khác lúc soạn migration, dừng lại.', r.bang;
    END IF;

    -- 2) Policy FOR ALL `true` vừa xoá cũng là quyền đọc → tạo lại SELECT như cũ.
    IF co_all THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_select_tat_ca', r.bang);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)',
                     r.bang || '_select_tat_ca', r.bang);
    END IF;

    -- 3) Policy ghi mới theo quyền module.
    IF r.s_ins IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_insert_quyen', r.bang);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)',
                     r.bang || '_insert_quyen', r.bang, pg_temp.dk_quyen(r.s_ins));
    END IF;
    IF r.s_upd IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_update_quyen', r.bang);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
                     r.bang || '_update_quyen', r.bang, pg_temp.dk_quyen(r.s_upd), pg_temp.dk_quyen(r.s_upd));
    END IF;
    IF r.s_del IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_delete_quyen', r.bang);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (%s)',
                     r.bang || '_delete_quyen', r.bang, pg_temp.dk_quyen(r.s_del));
    END IF;
  END LOOP;
END
$$;

-- 4) Trigger đồng bộ giá PO → phiếu nhập: chạy bằng quyền chủ hàm để người sửa PO không cần
--    quyền ghi phiếu kho.
ALTER FUNCTION public.fn_dong_bo_gia_po_sang_phieu_nhap() SECURITY DEFINER;
ALTER FUNCTION public.fn_dong_bo_gia_po_sang_phieu_nhap() SET search_path = public, pg_temp;
REVOKE ALL ON FUNCTION public.fn_dong_bo_gia_po_sang_phieu_nhap() FROM PUBLIC, anon;

-- 5) Kiểm: không còn policy ghi `true` của authenticated/public trên fp_mh_*, mọi bảng vẫn đọc được.
DO $$
DECLARE
  con int;
  thieu_select text;
BEGIN
  SELECT count(*) INTO con
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename LIKE 'fp\_mh\_%'
     AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
     AND (qual = 'true' OR with_check = 'true')
     AND roles && ARRAY['authenticated', 'public']::name[];
  IF con > 0 THEN
    RAISE EXCEPTION 'Còn % policy ghi true trên fp_mh_*.', con;
  END IF;

  SELECT string_agg(c.relname, ', ') INTO thieu_select
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname LIKE 'fp\_mh\_%'
     AND c.relrowsecurity
     AND NOT EXISTS (SELECT 1 FROM pg_policies pp
                      WHERE pp.schemaname = 'public' AND pp.tablename = c.relname
                        AND pp.cmd IN ('SELECT', 'ALL')
                        AND pp.roles && ARRAY['authenticated', 'public']::name[]);
  IF thieu_select IS NOT NULL THEN
    RAISE EXCEPTION 'Mất policy SELECT ở: %', thieu_select;
  END IF;
END
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- 124-rls-ghi-dot-1-kho-quy-luong.sql — Chặn ghi theo quyền module (ĐỢT 1)
--
-- Trước đây các bảng dưới đây có policy GHI `USING (true)` / `WITH CHECK (true)` → ai đăng nhập
-- cũng INSERT/UPDATE/DELETE được qua PostgREST, quyền chỉ chặn ở UI. Nay thay bằng
-- fn_co_quyen_module(module, actions) (migration 013/070) cho khớp tầng app (tinhCoQuyen).
--
-- Phạm vi đợt 1 (28 bảng):
--   - Kho Sơ chế  fp_farm_*  (module quan-ly-nha-so-che/<slug>)
--   - Kho Phân thuốc fp_pt_* (module phan-thuoc/<slug>, migration 029) — cùng khuôn với Sơ chế
--   - Sổ quỹ fp_tc_quy_thu_chi, fp_tc_hang_muc_thu_chi
--   - Báo cáo nhân công (cơ sở tính thưởng) + Thiết lập công lương
--
-- Quy tắc:
--   - Bảng phiếu/danh mục: INSERT = create · UPDATE = update (+ approve nếu module có duyệt, vì
--     duyệt/không duyệt là UPDATE thẳng trang_thai) · DELETE = delete. admin/all luôn được.
--   - Bảng chi tiết dùng quyền phiếu cha: mọi thao tác ghi cho ai có create/update/delete
--     (+ approve) trên module cha — sửa phiếu = xoá dòng cũ + chèn dòng mới; trigger
--     fp_*_de_xuat_mua_hang_after_update (SECURITY INVOKER) ghi chi tiết khi duyệt phiếu cha.
--   - Báo cáo nhân công: giữ đúng khuôn policy đã có ở bảng con fp_farm_bao_cao_nhan_cong_nv.
--   - SELECT giữ nguyên. Hàm/RPC SECURITY DEFINER (kiểm kê điều chỉnh, xác nhận nhận, trao đổi,
--     rpc_dknh_tao_phieu_xuat…) bỏ qua RLS, không đổi. FK ON DELETE CASCADE cũng bỏ qua RLS.
--   - Cấp cao (cap_bac = 1 / is_super_admin / chức vụ tt = 1) đi qua trong fn_co_quyen_module.
--
-- Chạy (chỉ sau khi Công duyệt):
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/124-rls-ghi-dot-1-kho-quy-luong.sql
-- =============================================================================

BEGIN;

DO $$
DECLARE
  r record;
  p record;
  so_xoa int;
  c_ins text;
  c_upd text;
  c_del text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      -- bảng, module_id, actions INSERT, actions UPDATE, actions DELETE
      -- ---- Kho Sơ chế ------------------------------------------------------------
      ('fp_farm_danh_muc_hang_hoa',             'quan-ly-nha-so-che/hang-hoa-phan-thuoc',        '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_farm_danh_sach_hang_hoa',            'quan-ly-nha-so-che/hang-hoa-phan-thuoc',        '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_farm_phieu_kho_phan_thuoc',          'quan-ly-nha-so-che/phieu-kho-phan-thuoc',       '{create,admin,all}', '{update,approve,admin,all}', '{delete,admin,all}'),
      ('fp_farm_phieu_kho_phan_thuoc_chi_tiet', 'quan-ly-nha-so-che/phieu-kho-phan-thuoc',       '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}'),
      ('fp_farm_de_xuat_mua_hang',              'quan-ly-nha-so-che/de-xuat-mua-hang',           '{create,admin,all}', '{update,approve,admin,all}', '{delete,admin,all}'),
      ('fp_farm_de_xuat_mua_hang_chi_tiet',     'quan-ly-nha-so-che/de-xuat-mua-hang',           '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}'),
      ('fp_farm_dot_kiem_ke_pt',                'quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc',     '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_farm_dot_kiem_ke_pt_kho',            'quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc',     '{create,update,delete,admin,all}', '{create,update,delete,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_farm_dot_kiem_ke_pt_chi_tiet',       'quan-ly-nha-so-che/kiem-ke-kho-phan-thuoc',     '{create,update,delete,admin,all}', '{create,update,delete,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_farm_tien_do_mua_hang',              'quan-ly-nha-so-che/thiet-lap-de-xuat-mua-hang', '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      -- ---- Kho Phân thuốc (migration 029) ---------------------------------------
      ('fp_pt_danh_muc_hang_hoa',               'phan-thuoc/hang-hoa-phan-thuoc',                '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_pt_danh_sach_hang_hoa',              'phan-thuoc/hang-hoa-phan-thuoc',                '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_pt_phieu_kho',                       'phan-thuoc/phieu-kho-phan-thuoc',               '{create,admin,all}', '{update,approve,admin,all}', '{delete,admin,all}'),
      ('fp_pt_phieu_kho_chi_tiet',              'phan-thuoc/phieu-kho-phan-thuoc',               '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}'),
      ('fp_pt_de_xuat_mua_hang',                'phan-thuoc/de-xuat-mua-hang',                   '{create,admin,all}', '{update,approve,admin,all}', '{delete,admin,all}'),
      ('fp_pt_de_xuat_mua_hang_chi_tiet',       'phan-thuoc/de-xuat-mua-hang',                   '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}', '{create,update,delete,approve,admin,all}'),
      ('fp_pt_dot_kiem_ke',                     'phan-thuoc/kiem-ke-kho-phan-thuoc',             '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_pt_dot_kiem_ke_kho',                 'phan-thuoc/kiem-ke-kho-phan-thuoc',             '{create,update,delete,admin,all}', '{create,update,delete,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_pt_dot_kiem_ke_chi_tiet',            'phan-thuoc/kiem-ke-kho-phan-thuoc',             '{create,update,delete,admin,all}', '{create,update,delete,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_pt_tien_do_mua_hang',                'phan-thuoc/thiet-lap-de-xuat-mua-hang',         '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      -- ---- Sổ quỹ (trigger fn_tc_quy_khoa_duyet vẫn chặn duyệt/sửa phiếu đã xét) -------
      ('fp_tc_quy_thu_chi',                     'tai-chinh/thu-chi-quy',                         '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_tc_hang_muc_thu_chi',                'tai-chinh/thiet-lap-quy',                       '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      -- ---- Báo cáo nhân công (khuôn như fp_farm_bao_cao_nhan_cong_nv) -----------------
      ('fp_farm_bao_cao_nhan_cong',             'quan-ly-nha-so-che/bao-cao-nhan-cong',          '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_farm_bao_cao_nhan_cong_ct',          'quan-ly-nha-so-che/bao-cao-nhan-cong',          '{create,update,admin,all}', '{create,update,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_farm_bao_cao_nhan_cong_ct_sub',      'quan-ly-nha-so-che/bao-cao-nhan-cong',          '{create,update,admin,all}', '{create,update,admin,all}', '{create,update,delete,admin,all}'),
      ('fp_farm_bao_cao_nhan_cong_kpi',         'quan-ly-nha-so-che/bao-cao-nhan-cong',          '{create,update,admin,all}', '{create,update,admin,all}', '{create,update,delete,admin,all}'),
      -- ---- Thiết lập công lương --------------------------------------------------
      ('fp_hr_thiet_lap_diem_cong_tru',         'hanh-chinh/thiet-lap-cong-luong',               '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}'),
      ('fp_hr_nhom_phieu_hanh_chinh',           'hanh-chinh/thiet-lap-cong-luong',               '{create,admin,all}', '{update,admin,all}', '{delete,admin,all}')
    ) AS v(bang, module_id, a_ins, a_upd, a_del)
  LOOP
    -- 1) Bỏ các policy ghi đang mở `true` (kể cả FOR ALL — bảng nào có ALL thì vẫn còn policy SELECT riêng).
    so_xoa := 0;
    FOR p IN
      SELECT policyname
        FROM pg_policies
       WHERE schemaname = 'public' AND tablename = r.bang
         AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
         AND (qual = 'true' OR with_check = 'true')
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, r.bang);
      so_xoa := so_xoa + 1;
    END LOOP;
    IF so_xoa = 0 THEN
      RAISE EXCEPTION 'Bảng % không còn policy ghi true — DB đã khác lúc soạn migration, dừng lại.', r.bang;
    END IF;

    -- 2) Policy mới theo quyền module. Bọc (SELECT …) để Postgres tính một lần mỗi câu lệnh.
    c_ins := format('(SELECT public.fn_co_quyen_module(%L, %L::text[]))', r.module_id, r.a_ins);
    c_upd := format('(SELECT public.fn_co_quyen_module(%L, %L::text[]))', r.module_id, r.a_upd);
    c_del := format('(SELECT public.fn_co_quyen_module(%L, %L::text[]))', r.module_id, r.a_del);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_insert_quyen', r.bang);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_update_quyen', r.bang);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.bang || '_delete_quyen', r.bang);

    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)',
                   r.bang || '_insert_quyen', r.bang, c_ins);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
                   r.bang || '_update_quyen', r.bang, c_upd, c_upd);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (%s)',
                   r.bang || '_delete_quyen', r.bang, c_del);
  END LOOP;
END
$$;

-- 3) Kiểm: không bảng nào trong đợt 1 còn policy ghi `true`, và mỗi bảng vẫn còn policy SELECT.
DO $$
DECLARE
  con int;
  thieu_select text;
BEGIN
  SELECT count(*) INTO con
    FROM pg_policies
   WHERE schemaname = 'public'
     AND (tablename ~ '^fp_(farm|pt)_(danh_muc_hang_hoa|danh_sach_hang_hoa|phieu_kho|de_xuat_mua_hang|dot_kiem_ke|tien_do_mua_hang)'
          OR tablename IN ('fp_tc_quy_thu_chi', 'fp_tc_hang_muc_thu_chi', 'fp_hr_thiet_lap_diem_cong_tru',
                           'fp_hr_nhom_phieu_hanh_chinh')
          OR tablename ~ '^fp_farm_bao_cao_nhan_cong')
     AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
     AND (qual = 'true' OR with_check = 'true');
  IF con > 0 THEN
    RAISE EXCEPTION 'Còn % policy ghi true trong phạm vi đợt 1.', con;
  END IF;

  SELECT string_agg(t, ', ') INTO thieu_select
    FROM unnest(ARRAY['fp_pt_phieu_kho', 'fp_farm_phieu_kho_phan_thuoc', 'fp_tc_quy_thu_chi',
                      'fp_hr_nhom_phieu_hanh_chinh', 'fp_farm_bao_cao_nhan_cong']) t
   WHERE NOT EXISTS (SELECT 1 FROM pg_policies
                      WHERE schemaname = 'public' AND tablename = t AND cmd IN ('SELECT', 'ALL'));
  IF thieu_select IS NOT NULL THEN
    RAISE EXCEPTION 'Mất policy SELECT ở: %', thieu_select;
  END IF;
END
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';

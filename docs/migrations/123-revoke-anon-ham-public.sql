-- 123: Thu hồi quyền EXECUTE của PUBLIC/anon trên các hàm schema public còn sót.
--
-- Postgres mặc định cho PUBLIC gọi mọi hàm mới → role `anon` (chưa đăng nhập) gọi được
-- qua PostgREST `/rpc/...`. Đo trên DB ngày 2026-12-06: 79 hàm anon gọi được —
--   * 64 hàm trigger (trả `trigger`, không gọi trực tiếp được; thu hồi cho sạch, trigger
--     vẫn chạy vì Postgres không kiểm EXECUTE lúc trigger bắn);
--   * 14 RPC/hàm phụ SECURITY INVOKER: rpc_fp_ts_distinct_* (4), rpc_nxt_by_period,
--     rpc_phieu_de_xuat_stats, rpc_farm_de_xuat_mua_hang_stats, rpc_ton_kho_matrix,
--     rpc_phieu_in_period, rpc_ton_at_date, remove_tag(s)_from_partners, fn_loc_cot_nang,
--     _nxt_norm_loai → giữ cho `authenticated` (frontend đang gọi; hàm invoker gọi lồng
--     nhau nên hàm phụ cũng cần quyền);
--   * 1 ngoại lệ CÓ CHỦ ĐÍCH: rpc_gscl_tra_cuu_tem(text) — trang tra cứu tem QR công khai
--     (migration 071), GIỮ NGUYÊN cho anon.
-- Các service role (auth_service, notify_service, sheets_service) không gọi hàm nào trong
-- danh sách (đã grep services/*).
--
-- Kiểm sau khi chạy: chỉ còn đúng rpc_gscl_tra_cuu_tem trong
--   select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')
--     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');

DO $$
DECLARE
  r record;
  n_trigger int := 0;
  n_ham int := 0;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS ham,
           p.prorettype = 'trigger'::regtype AS la_trigger
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
      AND p.proname <> 'rpc_gscl_tra_cuu_tem'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', r.ham);
    IF r.la_trigger THEN
      n_trigger := n_trigger + 1;
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', r.ham);
      n_ham := n_ham + 1;
    END IF;
  END LOOP;
  RAISE NOTICE '123: thu hồi % hàm trigger, % hàm thường (giữ cho authenticated)', n_trigger, n_ham;
END
$$;

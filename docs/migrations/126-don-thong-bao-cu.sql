-- =============================================================================
-- 126-don-thong-bao-cu.sql — Dọn thông báo cũ định kỳ
--
-- fp_var_thong_bao (~39.000 dòng) và outbox fp_var_su_kien_thong_bao (~19.000 dòng) tăng mãi,
-- không có gì dọn. Hàm dưới đây xoá:
--   - thông báo ĐÃ ĐỌC tạo trước 90 ngày (chưa đọc thì giữ, dù cũ);
--   - sự kiện outbox ĐÃ XỬ LÝ (tg_xu_ly có giá trị) trước 90 ngày — sự kiện chờ/lỗi giữ nguyên.
-- notify-service gọi mỗi ngày một lần (services/notify/src/don-dep.ts).
--
-- Nhật ký thay đổi (fp_var_nhat_ky_thay_doi) KHÔNG dọn ở đây: phải xuất file trước khi xoá →
-- scripts/nhat-ky-luu-tru.sh (giữ 12 tháng, Công chốt 06/12/2026).
--
-- Chạy (chỉ sau khi Công duyệt):
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/126-don-thong-bao-cu.sql
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_don_thong_bao_cu(p_so_ngay int DEFAULT 90)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_moc timestamptz;
  v_thong_bao int;
  v_su_kien int;
BEGIN
  IF p_so_ngay IS NULL OR p_so_ngay < 30 THEN
    RAISE EXCEPTION 'p_so_ngay phải >= 30 (nhận %)', p_so_ngay;
  END IF;
  v_moc := now() - make_interval(days => p_so_ngay);

  DELETE FROM public.fp_var_thong_bao
   WHERE da_doc AND tg_tao < v_moc;
  GET DIAGNOSTICS v_thong_bao = ROW_COUNT;

  DELETE FROM public.fp_var_su_kien_thong_bao
   WHERE tg_xu_ly IS NOT NULL AND tg_xu_ly < v_moc;
  GET DIAGNOSTICS v_su_kien = ROW_COUNT;

  RETURN jsonb_build_object('thong_bao', v_thong_bao, 'su_kien', v_su_kien);
END
$$;

COMMENT ON FUNCTION public.fn_don_thong_bao_cu(int) IS
  'Xoá thông báo đã đọc + sự kiện outbox đã xử lý cũ hơn p_so_ngay ngày (mặc định 90). Gọi bởi notify-service mỗi ngày (migration 126).';

REVOKE ALL ON FUNCTION public.fn_don_thong_bao_cu(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_don_thong_bao_cu(int) TO notify_service;

COMMIT;

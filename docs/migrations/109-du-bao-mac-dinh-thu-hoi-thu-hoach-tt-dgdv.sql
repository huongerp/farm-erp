-- =============================================================================
-- 109-du-bao-mac-dinh-thu-hoi-thu-hoach-tt-dgdv.sql — yêu cầu khách 29/11/2026
--
-- A) Dự báo SL đóng thùng: dòng 12 (tỷ lệ thu hồi TT) và 14 (quy cách đóng thùng TT) chỉ quản trị sửa
--    được → phiếu nhân viên tạo mang 0 → TT số thùng = 0. Mặc định 95% / 13 kg:
--    - Form mới đã điền sẵn (frontend); trigger BEFORE INSERT chặn thêm cho đường nhập khác: TT = 0 → 95% / 13.
--    - Sửa phiếu cũ đang 0 (9 phiếu 25/10–01/11, fp2/fp3). tong_so_thung_thuc_te là cột generated → tự tính lại.
--
-- B) Thu hoạch (fp_farm_thu_hoach): ô thực tế từng ngày = «Tổng thu» Đánh giá đầu vào cùng ngày + chi nhánh
--    (fn_dgdv_tong_ngay.tong_thu). Tuần thu hoạch là TUẦN ISO (frontend core/ngay-thu-hoach.ts), khác tuần
--    farm của ĐGĐV → quy ngày bằng isoyear / week / isodow.
--    - Ngày CÓ dữ liệu ĐGĐV (fn_dgdv_co_phieu_ngay: phiếu có ít nhất 1 lô) → ô khoá theo ĐGĐV.
--    - Ngày CHƯA có → giữ số nhập tay.
--    - fn_thu_hoach_dong_bo: gọi từ fn_dgdv_dong_bo_ngay (mọi trigger ĐGĐV đi qua hàm này).
--    - Trigger BEFORE INSERT OR UPDATE trên fp_farm_thu_hoach: ghi đè ngày có ĐGĐV (nhập tay / tạo kế hoạch
--      sau khi đã có ĐGĐV vẫn ra đúng số).
--    - RPC fn_thu_hoach_dgdv_tuan cho dialog «Nhập thực tế theo ngày» biết ngày nào khoá.
--    - Chạy bù mọi ngày đã có ĐGĐV.
--    Hạn chế: xoá hết ĐGĐV của một ngày thì ô thực tế giữ số cũ và mở lại cho nhập tay.
--
-- Giá trị cũ tra / khôi phục ở fp_var_nhat_ky_thay_doi (trigger nhật ký 016). Chạy lại được.
-- Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/109-du-bao-mac-dinh-thu-hoi-thu-hoach-tt-dgdv.sql
-- =============================================================================
BEGIN;

-- A) Dự báo: mặc định 95% / 13 kg ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_du_bao_trg_mac_dinh_tt()
    RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF COALESCE(NEW.ty_le_thu_hoi_thuc_te, 0) = 0 THEN
    NEW.ty_le_thu_hoi_thuc_te := 0.95;
  END IF;
  IF COALESCE(NEW.quy_cach_dong_thung_thuc_te, 0) = 0 THEN
    NEW.quy_cach_dong_thung_thuc_te := 13;
  END IF;
  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.fn_du_bao_trg_mac_dinh_tt() IS
  'Dự báo SL đóng thùng: phiếu mới thiếu tỷ lệ thu hồi / quy cách TT (= 0) → 95% / 13 kg (migration 109)';
REVOKE ALL ON FUNCTION public.fn_du_bao_trg_mac_dinh_tt() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_du_bao_mac_dinh_tt ON public.fp_farm_du_bao_sl_dong_thung;
CREATE TRIGGER trg_du_bao_mac_dinh_tt
  BEFORE INSERT ON public.fp_farm_du_bao_sl_dong_thung
  FOR EACH ROW EXECUTE FUNCTION public.fn_du_bao_trg_mac_dinh_tt();

UPDATE public.fp_farm_du_bao_sl_dong_thung SET ty_le_thu_hoi_thuc_te = 0.95 WHERE ty_le_thu_hoi_thuc_te = 0;
UPDATE public.fp_farm_du_bao_sl_dong_thung SET quy_cach_dong_thung_thuc_te = 13 WHERE quy_cach_dong_thung_thuc_te = 0;

-- B1) Tổng thu ĐGĐV của ngày, NULL nếu ngày chưa có dữ liệu ĐGĐV ---------------------------------
CREATE OR REPLACE FUNCTION public.fn_thu_hoach_tt_dgdv_ngay(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS numeric
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_thu bigint;
BEGIN
  IF p_ngay IS NULL OR p_id_chi_nhanh IS NULL OR NOT public.fn_dgdv_co_phieu_ngay(p_ngay, p_id_chi_nhanh) THEN
    RETURN NULL;
  END IF;
  SELECT t.tong_thu INTO v_thu FROM public.fn_dgdv_tong_ngay(p_ngay, p_id_chi_nhanh) t;
  RETURN COALESCE(v_thu, 0);
END;
$$;
COMMENT ON FUNCTION public.fn_thu_hoach_tt_dgdv_ngay(date, bigint) IS
  'Thu hoạch: thực tế ngày = Tổng thu ĐGĐV; NULL = ngày chưa có dữ liệu ĐGĐV (nhập tay) — migration 109';
REVOKE ALL ON FUNCTION public.fn_thu_hoach_tt_dgdv_ngay(date, bigint) FROM PUBLIC, anon, authenticated;

-- B2) Trigger khoá ô thực tế theo ĐGĐV ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_thu_hoach_trg_khoa_tt()
    RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_t2 date;
BEGIN
  IF NEW.id_chi_nhanh IS NULL OR NEW.nam IS NULL OR NEW.tuan IS NULL THEN
    RETURN NEW;
  END IF;
  v_t2 := to_date(NEW.nam::text || '-' || NEW.tuan::text, 'IYYY-IW');
  NEW.thuc_te_t2 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2,     NEW.id_chi_nhanh), NEW.thuc_te_t2);
  NEW.thuc_te_t3 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 1, NEW.id_chi_nhanh), NEW.thuc_te_t3);
  NEW.thuc_te_t4 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 2, NEW.id_chi_nhanh), NEW.thuc_te_t4);
  NEW.thuc_te_t5 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 3, NEW.id_chi_nhanh), NEW.thuc_te_t5);
  NEW.thuc_te_t6 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 4, NEW.id_chi_nhanh), NEW.thuc_te_t6);
  NEW.thuc_te_t7 := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 5, NEW.id_chi_nhanh), NEW.thuc_te_t7);
  NEW.thuc_te_cn := COALESCE(public.fn_thu_hoach_tt_dgdv_ngay(v_t2 + 6, NEW.id_chi_nhanh), NEW.thuc_te_cn);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_thu_hoach_trg_khoa_tt() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_thu_hoach_khoa_tt ON public.fp_farm_thu_hoach;
CREATE TRIGGER trg_thu_hoach_khoa_tt
  BEFORE INSERT OR UPDATE ON public.fp_farm_thu_hoach
  FOR EACH ROW EXECUTE FUNCTION public.fn_thu_hoach_trg_khoa_tt();

-- B3) Đồng bộ một ngày: ĐGĐV đổi → ô thực tế của dòng thu hoạch tuần ISO tương ứng ------------------
CREATE OR REPLACE FUNCTION public.fn_thu_hoach_dong_bo(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v numeric;
  v_dow integer;
BEGIN
  v := public.fn_thu_hoach_tt_dgdv_ngay(p_ngay, p_id_chi_nhanh);
  IF v IS NULL THEN
    RETURN;
  END IF;
  v_dow := extract(isodow FROM p_ngay)::integer;
  UPDATE public.fp_farm_thu_hoach
     SET thuc_te_t2 = CASE WHEN v_dow = 1 THEN v ELSE thuc_te_t2 END,
         thuc_te_t3 = CASE WHEN v_dow = 2 THEN v ELSE thuc_te_t3 END,
         thuc_te_t4 = CASE WHEN v_dow = 3 THEN v ELSE thuc_te_t4 END,
         thuc_te_t5 = CASE WHEN v_dow = 4 THEN v ELSE thuc_te_t5 END,
         thuc_te_t6 = CASE WHEN v_dow = 5 THEN v ELSE thuc_te_t6 END,
         thuc_te_t7 = CASE WHEN v_dow = 6 THEN v ELSE thuc_te_t7 END,
         thuc_te_cn = CASE WHEN v_dow = 7 THEN v ELSE thuc_te_cn END
   WHERE id_chi_nhanh = p_id_chi_nhanh
     AND nam = extract(isoyear FROM p_ngay)::integer
     AND tuan = extract(week FROM p_ngay)::integer
     AND (CASE v_dow
            WHEN 1 THEN thuc_te_t2 WHEN 2 THEN thuc_te_t3 WHEN 3 THEN thuc_te_t4 WHEN 4 THEN thuc_te_t5
            WHEN 5 THEN thuc_te_t6 WHEN 6 THEN thuc_te_t7 ELSE thuc_te_cn
          END) IS DISTINCT FROM v;
END;
$$;
COMMENT ON FUNCTION public.fn_thu_hoach_dong_bo(date, bigint) IS
  'Thu hoạch: ghi Tổng thu ĐGĐV của ngày vào ô thực tế (tuần ISO) — migration 109';
REVOKE ALL ON FUNCTION public.fn_thu_hoach_dong_bo(date, bigint) FROM PUBLIC, anon, authenticated;

-- B4) Thay thân fn_dgdv_dong_bo_ngay (060): thêm đồng bộ thu hoạch ----------------------------------
CREATE OR REPLACE FUNCTION public.fn_dgdv_dong_bo_ngay(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF p_ngay IS NULL OR p_id_chi_nhanh IS NULL THEN
    RETURN;
  END IF;

  PERFORM public.fn_dgdv_dong_bo_bcsc(p_ngay, p_id_chi_nhanh);
  PERFORM public.fn_du_bao_dong_bo(p_ngay, p_id_chi_nhanh);
  PERFORM public.fn_thu_hoach_dong_bo(p_ngay, p_id_chi_nhanh);
END;
$$;

-- B5) RPC cho dialog «Nhập thực tế theo ngày»: 7 ngày của tuần ISO --------------------------------
CREATE OR REPLACE FUNCTION public.fn_thu_hoach_dgdv_tuan(p_nam integer, p_tuan integer, p_id_chi_nhanh bigint)
    RETURNS TABLE (thu text, ngay date, tong_thu numeric, co_dgdv boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT (ARRAY['t2','t3','t4','t5','t6','t7','cn'])[g.i + 1],
         d.ngay,
         COALESCE(x.v, 0),
         x.v IS NOT NULL
    FROM generate_series(0, 6) AS g(i)
    CROSS JOIN LATERAL (SELECT to_date(p_nam::text || '-' || p_tuan::text, 'IYYY-IW') + g.i AS ngay) d
    CROSS JOIN LATERAL (SELECT public.fn_thu_hoach_tt_dgdv_ngay(d.ngay, p_id_chi_nhanh) AS v) x
   ORDER BY g.i;
$$;
COMMENT ON FUNCTION public.fn_thu_hoach_dgdv_tuan(integer, integer, bigint) IS
  'Thu hoạch: 7 ngày của tuần ISO — Tổng thu ĐGĐV + ngày đó có dữ liệu ĐGĐV chưa (ô thực tế khoá) — migration 109';
REVOKE ALL ON FUNCTION public.fn_thu_hoach_dgdv_tuan(integer, integer, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_thu_hoach_dgdv_tuan(integer, integer, bigint) TO authenticated;

-- B6) Chạy bù mọi ngày đã có ĐGĐV ------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT DISTINCT p.ngay, p.id_chi_nhanh
      FROM public.fp_farm_dgdv p
      JOIN public.fp_farm_dgdv_lo l ON l.id_phieu = p.id
     WHERE p.ngay IS NOT NULL AND p.id_chi_nhanh IS NOT NULL
  LOOP
    PERFORM public.fn_thu_hoach_dong_bo(r.ngay, r.id_chi_nhanh);
  END LOOP;
END;
$$;

COMMIT;

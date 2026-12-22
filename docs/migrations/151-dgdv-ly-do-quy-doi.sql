-- =============================================================================
-- 151-dgdv-ly-do-quy-doi.sql — Dòng 10.1 Dự báo SL đóng thùng nhận diện buồng nhỏ theo DANH MỤC lý do đánh giá
--
-- Trước (128): fn_dgdv_buong_4_5_nai_ngay dò chữ «4-5 n» bằng regex cứng → đổi tên lý do, hoặc khách muốn quy đổi
-- thêm loại khác (vd «6 nải») là phải sửa code; đổi tên thì 10.1 về 0 mà không ai biết.
--
-- Nay: lý do đánh giá được đánh dấu quy đổi trong Cài đặt, theo khoảng ngày của PHIẾU:
--   quy_doi_tu_ngay  : áp từ ngày này; NULL = không quy đổi
--   quy_doi_den_ngay : ngày cuối còn áp (bỏ dấu giữa chừng thì ngày cũ giữ nguyên số); NULL = còn áp
--   ten_cu           : tên đã dùng trước khi đổi tên — phiếu cũ ghi tên cũ vẫn khớp (trigger tự lưu)
-- Khớp chữ: không phân biệt hoa thường / khoảng trắng / kiểu gạch («4 - 5», «4,5», «4–5»), nhận cả ô ghép nhiều lý do
-- («Nấm xanh.4,5 nải»). Không nhận khi đứng ngay sau ≤ < ≥ > hoặc số khác («Buồng (≤ 6 nải)» khác «6 nải»).
--
-- Đổi dấu / khoảng ngày → trigger tính lại đúng các ngày bị ảnh hưởng (fn_du_bao_dong_bo). Lý do đã từng quy đổi
-- thì không xoá được.
--
-- Cuối file so kết quả cũ – mới của MỌI (ngày, chi nhánh): lệch một ngày là huỷ cả migration → số cũ không đổi.
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/151-dgdv-ly-do-quy-doi.sql
-- =============================================================================
BEGIN;

-- Kết quả trước khi đổi hàm
CREATE TEMP TABLE _truoc_151 ON COMMIT DROP AS
SELECT x.ngay, x.id_chi_nhanh, public.fn_dgdv_buong_4_5_nai_ngay(x.ngay, x.id_chi_nhanh) AS so
  FROM (SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_dgdv) x;

ALTER TABLE public.fp_var_dgdv_ly_do
  ADD COLUMN IF NOT EXISTS quy_doi_tu_ngay date,
  ADD COLUMN IF NOT EXISTS quy_doi_den_ngay date,
  ADD COLUMN IF NOT EXISTS ten_cu text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.fp_var_dgdv_ly_do DROP CONSTRAINT IF EXISTS fp_var_dgdv_ly_do_quy_doi_check;
ALTER TABLE public.fp_var_dgdv_ly_do ADD CONSTRAINT fp_var_dgdv_ly_do_quy_doi_check CHECK (
  (quy_doi_tu_ngay IS NULL AND quy_doi_den_ngay IS NULL)
  OR (loai = 'danh_gia' AND quy_doi_tu_ngay IS NOT NULL AND (quy_doi_den_ngay IS NULL OR quy_doi_den_ngay >= quy_doi_tu_ngay))
);

COMMENT ON COLUMN public.fp_var_dgdv_ly_do.quy_doi_tu_ngay IS
  'Buồng có đánh giá này tính vào dòng 10.1 (quy đổi buồng nhỏ) của Dự báo SL đóng thùng từ ngày phiếu này; NULL = không (migration 151)';
COMMENT ON COLUMN public.fp_var_dgdv_ly_do.quy_doi_den_ngay IS 'Ngày phiếu cuối cùng còn quy đổi; NULL = còn áp (migration 151)';
COMMENT ON COLUMN public.fp_var_dgdv_ly_do.ten_cu IS 'Các tên trước khi đổi — để chữ đã lưu trên phiếu cũ vẫn khớp; trigger tự ghi (migration 151)';

-- Chuẩn hoá chữ để so khớp
CREATE OR REPLACE FUNCTION public.fn_dgdv_khoa_ly_do(p text)
    RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
    SET search_path TO 'public'
    AS $$
  SELECT btrim(regexp_replace(
           regexp_replace(lower(normalize(COALESCE(p, ''), NFC)), '(\d)\s*[-–—,.]\s*(?=\d)', '\1-', 'g'),
           '\s+', ' ', 'g'));
$$;
COMMENT ON FUNCTION public.fn_dgdv_khoa_ly_do(text) IS
  'Khoá so khớp chữ đánh giá: chữ thường, gọn khoảng trắng, «4 - 5» = «4,5» = «4–5» (migration 151)';

-- Regex tìm một tên lý do trong ô đánh giá (ô có thể ghép nhiều lý do)
CREATE OR REPLACE FUNCTION public.fn_dgdv_mau_tim_ly_do(p_ten text)
    RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
    SET search_path TO 'public'
    AS $$
  SELECT '(^|[^-0-9≤<≥> ]) *' || regexp_replace(public.fn_dgdv_khoa_ly_do(p_ten), '([^[:alnum:] ])', '\\\1', 'g')
         || '($|[^[:alnum:]])';
$$;

CREATE OR REPLACE FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS bigint
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  WITH mau AS MATERIALIZED (
    SELECT DISTINCT public.fn_dgdv_mau_tim_ly_do(t.ten) AS re
      FROM public.fp_var_dgdv_ly_do ld
     CROSS JOIN LATERAL unnest(ld.ten_cu || ld.ten) AS t(ten)
     WHERE ld.loai = 'danh_gia'
       AND p_ngay >= ld.quy_doi_tu_ngay
       AND p_ngay <= COALESCE(ld.quy_doi_den_ngay, p_ngay)
       AND btrim(t.ten) <> ''
  )
  SELECT COALESCE(SUM(GREATEST(0, d.so_luong - d.so_luong_huy)), 0)::bigint
    FROM public.fp_farm_dgdv_dong d
    JOIN public.fp_farm_dgdv_lo l ON l.id = d.id_phieu_lo
    JOIN public.fp_farm_dgdv p ON p.id = l.id_phieu
   WHERE p.ngay = p_ngay
     AND p.id_chi_nhanh = p_id_chi_nhanh
     AND d.danh_gia IS NOT NULL
     AND EXISTS (SELECT 1 FROM mau WHERE public.fn_dgdv_khoa_ly_do(d.danh_gia) ~ mau.re);
$$;
COMMENT ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) IS
  'Đánh giá đầu vào: Σ max(0, số lượng − huỷ) các ô có đánh giá được đánh dấu «quy đổi buồng nhỏ» trong danh mục lý do — '
  'dòng 10.1 Dự báo SL đóng thùng (migration 151, thay regex cứng của 128)';

-- Đổi tên → lưu tên cũ; chặn xoá lý do đã dùng để quy đổi
CREATE OR REPLACE FUNCTION public.fn_dgdv_trg_ly_do_truoc()
    RETURNS trigger LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.quy_doi_tu_ngay IS NOT NULL THEN
      RAISE EXCEPTION 'Lý do «%» đang (hoặc đã từng) dùng để quy đổi buồng ở Dự báo SL đóng thùng nên không xoá được', OLD.ten;
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.ten IS DISTINCT FROM OLD.ten THEN
    NEW.ten_cu := array_remove(array_remove(NEW.ten_cu, OLD.ten), NEW.ten) || OLD.ten;
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_dgdv_ly_do_truoc BEFORE UPDATE OR DELETE ON public.fp_var_dgdv_ly_do
  FOR EACH ROW EXECUTE FUNCTION public.fn_dgdv_trg_ly_do_truoc();

-- Đổi khoảng ngày quy đổi → tính lại dự báo từ ngày đầu tiên bị ảnh hưởng
CREATE OR REPLACE FUNCTION public.fn_dgdv_trg_ly_do_quy_doi()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_tu date;
  v_tu_cu date;
  v_den_cu date;
  r record;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_tu_cu := OLD.quy_doi_tu_ngay;
    v_den_cu := OLD.quy_doi_den_ngay;
  END IF;
  IF v_tu_cu IS DISTINCT FROM NEW.quy_doi_tu_ngay THEN
    v_tu := LEAST(v_tu_cu, NEW.quy_doi_tu_ngay);
  ELSIF v_den_cu IS DISTINCT FROM NEW.quy_doi_den_ngay THEN
    v_tu := LEAST(v_den_cu, NEW.quy_doi_den_ngay) + 1;
  END IF;
  IF v_tu IS NULL THEN
    RETURN NULL;
  END IF;
  FOR r IN SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_du_bao_sl_dong_thung WHERE ngay >= v_tu LOOP
    PERFORM public.fn_du_bao_dong_bo(r.ngay, r.id_chi_nhanh);
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_dgdv_khoa_ly_do(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_dgdv_mau_tim_ly_do(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_dgdv_trg_ly_do_truoc() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_dgdv_trg_ly_do_quy_doi() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_dgdv_khoa_ly_do(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_dgdv_mau_tim_ly_do(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) TO authenticated;

-- Gieo: «4-5 nải» quy đổi từ đầu (như regex cũ). Trước khi gắn trigger tính lại — số không đổi nên không cần tính lại.
UPDATE public.fp_var_dgdv_ly_do SET quy_doi_tu_ngay = DATE '2000-01-01'
 WHERE loai = 'danh_gia' AND quy_doi_tu_ngay IS NULL AND public.fn_dgdv_khoa_ly_do(ten) = '4-5 nải'
   AND NOT EXISTS (SELECT 1 FROM public.fp_var_dgdv_ly_do x WHERE x.quy_doi_tu_ngay IS NOT NULL);

CREATE OR REPLACE TRIGGER trg_dgdv_ly_do_quy_doi AFTER INSERT OR UPDATE ON public.fp_var_dgdv_ly_do
  FOR EACH ROW EXECUTE FUNCTION public.fn_dgdv_trg_ly_do_quy_doi();

-- Đối chiếu cũ – mới
DO $$
DECLARE
  v_lech text;
  v_tong bigint;
BEGIN
  SELECT string_agg(format('%s / CN %s: %s → %s', ngay, id_chi_nhanh, so, moi), '; ')
    INTO v_lech
    FROM (SELECT t.*, public.fn_dgdv_buong_4_5_nai_ngay(t.ngay, t.id_chi_nhanh) AS moi FROM _truoc_151 t) x
   WHERE so IS DISTINCT FROM moi;
  IF v_lech IS NOT NULL THEN
    RAISE EXCEPTION 'Dòng 10.1 lệch so với trước, huỷ migration: %', v_lech;
  END IF;
  SELECT sum(so) INTO v_tong FROM _truoc_151;
  RAISE NOTICE 'Khớp mọi ngày; tổng buồng 4-5 nải = %', v_tong;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';

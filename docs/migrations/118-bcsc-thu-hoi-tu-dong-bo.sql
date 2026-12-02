-- =============================================================================
-- 118-bcsc-thu-hoi-tu-dong-bo.sql — Báo cáo sơ chế: dòng KPI «Tỷ lệ thu hồi» tự khớp Bảng dự báo đóng thùng
--
-- Vấn đề: mục tiêu dòng «Tỷ lệ thu hồi» (= tổng số thùng dự kiến ĐBĐT cùng ngày + nhà sơ chế) chỉ được
-- ghi lúc bấm Lưu phiếu sơ chế. ĐBĐT nhập muộn / sửa sau → số đã lưu cũ (mục tiêu 0, lệch), trong khi
-- thưởng vượt công nhân (Báo cáo nhân công) đọc đúng số đã lưu → tính sai mà không ai thấy.
--
-- Cách làm: fn_bcsc_dong_bo_thu_hoi(ngay, chi nhánh) tính lại dòng đó theo dữ liệu hiện tại, cùng công thức
-- với app (features/quan-ly-nha-so-che/bao-cao-so-che/core/bcsc-kpi.ts):
--   thực tế  = Σ phẩm cấp quy đổi (có hệ số → round4(số thùng × hệ số), không → so_thung_quy_doi đã lưu)
--   mục tiêu = fp_farm_du_bao_sl_dong_thung.tong_so_thung_thuc_te (không có ĐBĐT → NULL)
--   %        = (thực tế − mục tiêu) / mục tiêu × 100; Đạt khi thực tế ≥ mục tiêu; mục tiêu ≤ 0 → không so.
-- Gọi từ:
--   * trigger ĐBĐT (thêm / sửa / xoá)            → phiếu sơ chế cùng ngày + nhà sơ chế cập nhật theo.
--   * trigger KPI sơ chế (sau mỗi lần chèn dòng) → app bản cũ (PWA chưa cập nhật) lưu thiếu dòng thì tự bù.
-- Chỉ ghi khi số khác (tránh rác nhật ký). Không đụng các cột thưởng. Phiếu không có dòng KPI nào → bỏ qua.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/118-bcsc-thu-hoi-tu-dong-bo.sql
-- =============================================================================

BEGIN;

-- Text KPI → numeric an toàn (ô nhập tay cũ có thể là chữ; ép kiểu lỗi sẽ chặn cả lần lưu phiếu).
CREATE OR REPLACE FUNCTION public.fn_bcsc_so_kpi(p text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN btrim(p) ~ '^-?[0-9]+(\.[0-9]+)?$' THEN btrim(p)::numeric END;
$$;

CREATE OR REPLACE FUNCTION public.fn_bcsc_dong_bo_thu_hoi(p_ngay date, p_id_chi_nhanh bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ten CONSTANT text := 'Tỷ lệ thu hồi';
  v_id_bc bigint;
  v_tt numeric;
  v_mt numeric;
  v_pt numeric;
  v_dg text;
  v_kpi public.fp_farm_bao_cao_so_che_kpi%ROWTYPE;
BEGIN
  IF p_ngay IS NULL OR p_id_chi_nhanh IS NULL THEN
    RETURN;
  END IF;

  SELECT round(d.tong_so_thung_thuc_te::numeric, 4) INTO v_mt
  FROM public.fp_farm_du_bao_sl_dong_thung d
  WHERE d.ngay = p_ngay AND d.id_chi_nhanh = p_id_chi_nhanh
  ORDER BY d.id
  LIMIT 1;

  FOR v_id_bc IN
    SELECT b.id FROM public.fp_farm_bao_cao_so_che b
    WHERE b.ngay = p_ngay AND b.id_chi_nhanh = p_id_chi_nhanh
  LOOP
    CONTINUE WHEN NOT EXISTS (SELECT 1 FROM public.fp_farm_bao_cao_so_che_kpi k WHERE k.id_bao_cao = v_id_bc);

    SELECT round(coalesce(sum(
             CASE WHEN p.he_so_quy_doi IS NOT NULL AND p.he_so_quy_doi >= 0
                  THEN round(coalesce(p.so_thung, 0) * p.he_so_quy_doi, 4)
                  ELSE coalesce(p.so_thung_quy_doi, 0) END), 0), 4)
      INTO v_tt
    FROM public.fp_farm_bao_cao_so_che_pham_cap p
    WHERE p.id_bao_cao = v_id_bc;

    IF v_mt > 0 THEN
      v_pt := round((v_tt - v_mt) / v_mt * 100, 4);
      v_dg := CASE WHEN v_tt >= v_mt THEN 'Đạt' ELSE 'Không đạt' END;
    ELSE
      v_pt := NULL;
      v_dg := NULL;
    END IF;

    SELECT * INTO v_kpi
    FROM public.fp_farm_bao_cao_so_che_kpi k
    WHERE k.id_bao_cao = v_id_bc AND k.ten_hang_muc = v_ten
    ORDER BY k.thu_tu, k.id
    LIMIT 1;

    IF NOT FOUND THEN
      INSERT INTO public.fp_farm_bao_cao_so_che_kpi
        (id_bao_cao, thu_tu, ten_hang_muc, don_vi_tinh, muc_tieu, thuc_te, phan_tram, danh_gia,
         tien_thuong, thuong_ql, thuong_nhom_tia, thuong_nhom_cp, ghi_chu)
      SELECT v_id_bc, coalesce(max(k.thu_tu), 0) + 1, v_ten, 'thùng',
             trim_scale(v_mt)::text, trim_scale(v_tt)::text, v_pt, v_dg, 0, 0, 0, 0, NULL
      FROM public.fp_farm_bao_cao_so_che_kpi k
      WHERE k.id_bao_cao = v_id_bc;
    ELSIF public.fn_bcsc_so_kpi(v_kpi.muc_tieu) IS DISTINCT FROM v_mt
       OR public.fn_bcsc_so_kpi(v_kpi.thuc_te) IS DISTINCT FROM v_tt
       OR round(v_kpi.phan_tram, 4) IS DISTINCT FROM v_pt
       OR v_kpi.danh_gia IS DISTINCT FROM v_dg
       OR v_kpi.don_vi_tinh IS DISTINCT FROM 'thùng' THEN
      UPDATE public.fp_farm_bao_cao_so_che_kpi
         SET muc_tieu = trim_scale(v_mt)::text,
             thuc_te = trim_scale(v_tt)::text,
             phan_tram = v_pt,
             danh_gia = v_dg,
             don_vi_tinh = 'thùng'
       WHERE id = v_kpi.id;
    END IF;
  END LOOP;
END;
$$;

-- ĐBĐT thêm / sửa / xoá → phiếu sơ chế cùng ngày + nhà sơ chế (cả chỗ cũ nếu đổi ngày / nhà).
CREATE OR REPLACE FUNCTION public.fn_trg_dbdt_dong_bo_thu_hoi()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM public.fn_bcsc_dong_bo_thu_hoi(NEW.ngay, NEW.id_chi_nhanh);
  END IF;
  IF TG_OP = 'DELETE'
     OR (TG_OP = 'UPDATE' AND (OLD.ngay, OLD.id_chi_nhanh) IS DISTINCT FROM (NEW.ngay, NEW.id_chi_nhanh)) THEN
    PERFORM public.fn_bcsc_dong_bo_thu_hoi(OLD.ngay, OLD.id_chi_nhanh);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_dbdt_dong_bo_thu_hoi ON public.fp_farm_du_bao_sl_dong_thung;
CREATE TRIGGER trg_dbdt_dong_bo_thu_hoi
  AFTER INSERT OR UPDATE OR DELETE ON public.fp_farm_du_bao_sl_dong_thung
  FOR EACH ROW EXECUTE FUNCTION public.fn_trg_dbdt_dong_bo_thu_hoi();

-- App lưu phiếu: xoá rồi chèn lại toàn bộ dòng KPI (sau phẩm cấp) → chạy một lần cho mỗi phiếu vừa chèn.
-- pg_trigger_depth() > 1: lần chèn do chính fn_bcsc_dong_bo_thu_hoi gây ra → bỏ qua, không lặp.
CREATE OR REPLACE FUNCTION public.fn_trg_bcsc_kpi_dong_bo_thu_hoi()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;
  FOR r IN
    SELECT DISTINCT b.ngay, b.id_chi_nhanh
    FROM moi m
    JOIN public.fp_farm_bao_cao_so_che b ON b.id = m.id_bao_cao
  LOOP
    PERFORM public.fn_bcsc_dong_bo_thu_hoi(r.ngay, r.id_chi_nhanh);
  END LOOP;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_bcsc_kpi_dong_bo_thu_hoi ON public.fp_farm_bao_cao_so_che_kpi;
CREATE TRIGGER trg_bcsc_kpi_dong_bo_thu_hoi
  AFTER INSERT ON public.fp_farm_bao_cao_so_che_kpi
  REFERENCING NEW TABLE AS moi
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_trg_bcsc_kpi_dong_bo_thu_hoi();

REVOKE ALL ON FUNCTION public.fn_bcsc_dong_bo_thu_hoi(date, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_trg_dbdt_dong_bo_thu_hoi() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_trg_bcsc_kpi_dong_bo_thu_hoi() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_bcsc_so_kpi(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_bcsc_so_kpi(text) TO authenticated;

-- Đồng bộ một lượt mọi phiếu đang có (không đổi gì nếu đã khớp).
SELECT public.fn_bcsc_dong_bo_thu_hoi(b.ngay, b.id_chi_nhanh)
FROM (SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_bao_cao_so_che) b;

COMMIT;

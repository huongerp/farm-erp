-- =============================================================================
-- 120-bcsc-thu-hoi-so-thung-that.sql — Báo cáo sơ chế: dòng KPI «Tỷ lệ thu hồi» lấy SỐ THÙNG THẬT
--
-- Yêu cầu khách 03/12/2026: thực tế dòng «Tỷ lệ thu hồi» (thưởng vượt công nhân đọc dòng này) lấy theo
-- tổng cột «Số thùng» của bảng phẩm cấp, KHÔNG lấy số thùng quy đổi hệ số (vd 1.363 thay vì 1.348,35).
-- Mục tiêu giữ nguyên = tổng số thùng dự kiến (TT) của Bảng dự báo đóng thùng — tỷ lệ thu hồi TT ở đó nay
-- người sửa được phiếu tự chỉnh (frontend), chuối không đạt thì giảm %.
--
-- Thay thân fn_bcsc_dong_bo_thu_hoi (118), chỉ đổi cách tính thực tế; cùng công thức với app
-- (features/quan-ly-nha-so-che/bao-cao-so-che/core/bcsc-kpi.ts, tham số tongSoThung):
--   thực tế  = Σ fp_farm_bao_cao_so_che_pham_cap.so_thung
--   mục tiêu = fp_farm_du_bao_sl_dong_thung.tong_so_thung_thuc_te (không có ĐBĐT → NULL)
--   %        = (thực tế − mục tiêu) / mục tiêu × 100; Đạt khi thực tế ≥ mục tiêu; mục tiêu ≤ 0 → không so.
-- Trigger của 118 giữ nguyên (gọi hàm theo tên). Cuối file tính lại MỌI phiếu đã có (chỉ ghi khi số khác).
-- KPI giám sát (rpc_kpi_gs_so_lieu_thang) KHÔNG đổi — vẫn tính thu hồi theo số thùng quy đổi.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/120-bcsc-thu-hoi-so-thung-that.sql
-- =============================================================================

BEGIN;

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

    -- Số thùng thật (không nhân hệ số quy đổi).
    SELECT round(coalesce(sum(coalesce(p.so_thung, 0)), 0)::numeric, 4)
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

REVOKE ALL ON FUNCTION public.fn_bcsc_dong_bo_thu_hoi(date, bigint) FROM PUBLIC, anon, authenticated;

-- Tính lại mọi phiếu đang có theo số thùng thật (không đổi gì nếu đã khớp).
SELECT public.fn_bcsc_dong_bo_thu_hoi(b.ngay, b.id_chi_nhanh)
FROM (SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_bao_cao_so_che) b;

COMMIT;

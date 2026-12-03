-- =============================================================================
-- 119-kpi-giam-sat-phan-anh-theo-thang-nhan.sql — KPI giám sát: chỉnh theo trả lời của khách 03/12/2026
--
--   1. rpc_kpi_gs_so_lieu_thang: cont bị phản ánh (KPI 3) tính vào THÁNG NHẬN phản ánh (xuất tháng 10,
--      phản ánh tháng 11 → trừ tháng 11), không theo tháng xuất cont. KPI chốt sớm nên vụ nhập SAU lúc
--      chốt tháng nhận (ngày nhận lùi vào tháng đã chốt) được dời sang tháng nhập — «phát sinh trừ lại».
--   2. rpc_kpi_gs_chot_thang: bắt buộc giám sát phụ trách 2 hoặc 3 nhà sơ chế mới chốt được.
-- Chốt / mở chốt vẫn chỉ super admin (116).
--
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/119-kpi-giam-sat-phan-anh-theo-thang-nhan.sql
-- =============================================================================
BEGIN;

-- Giám sát (không phải cấp cao) chỉ lấy được farm mình được phân công tháng đó.
-- KPI 3: cont bị phản ánh tính theo tháng NHẬN phản ánh (chị chốt 03/12/2026), không theo tháng xuất cont.
-- KPI 1 chỉ cộng những ngày có CẢ báo cáo sơ chế và dự báo đóng thùng (như dòng «Tỷ lệ thu hồi» trên phiếu).
CREATE OR REPLACE FUNCTION public.rpc_kpi_gs_so_lieu_thang(p_thang date, p_chi_nhanh_ids bigint[])
RETURNS TABLE (
    id_chi_nhanh bigint,
    so_ngay_bao_cao integer,
    thung_thuc_te numeric,
    thung_du_kien numeric,
    so_ngay_thu_hoi integer,
    kg_xuat_khau numeric,
    buong_so_che numeric,
    cont_xuat integer,
    cont_phan_anh integer,
    gscl_khong_dat integer,
    loi_so_lan jsonb,
    loi_tong_tru jsonb,
    pct_thung_hu_kho numeric,
    pct_vuot_vat_tu numeric
)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_tu date := date_trunc('month', p_thang)::date;
  v_den date := (date_trunc('month', p_thang) + interval '1 month')::date;
  v_ids bigint[];
BEGIN
  IF NOT public.fn_co_quyen_module('quan-ly-nha-so-che/kpi-giam-sat',
       ARRAY['view', 'create', 'update', 'delete', 'approve', 'admin', 'all']) THEN
    RAISE EXCEPTION 'Bạn chưa có quyền xem KPI giám sát.' USING ERRCODE = 'P0001';
  END IF;

  IF public.fn_kpi_gs_cap_cao() THEN
    v_ids := COALESCE(p_chi_nhanh_ids, ARRAY[]::bigint[]);
  ELSE
    SELECT COALESCE(array_agg(pc.id_chi_nhanh), ARRAY[]::bigint[]) INTO v_ids
      FROM public.fp_farm_kpi_gs_phan_cong pc
     WHERE pc.thang = v_tu
       AND pc.id_nhan_vien = public.nhan_vien_hien_tai_id()
       AND pc.id_chi_nhanh = ANY (COALESCE(p_chi_nhanh_ids, ARRAY[]::bigint[]));
  END IF;

  RETURN QUERY
  WITH cn AS (
    SELECT unnest(v_ids) AS id
  ),
  bc AS (
    SELECT b.id, b.id_chi_nhanh, b.ngay
      FROM public.fp_farm_bao_cao_so_che b
     WHERE b.id_chi_nhanh = ANY (v_ids) AND b.ngay >= v_tu AND b.ngay < v_den
  ),
  pc_ngay AS (
    SELECT bc.id_chi_nhanh, bc.ngay,
           sum(CASE WHEN p.he_so_quy_doi IS NOT NULL THEN round(p.so_thung * p.he_so_quy_doi, 4)
                    ELSE p.so_thung_quy_doi END) AS thung_qd,
           sum(CASE WHEN lower(btrim(p.ten_pham_cap)) IN ('nải', 'cp') AND p.so_thung > 0 AND p.so_tham_chieu > 0
                    THEN p.so_thung * p.so_tham_chieu ELSE 0 END) AS kg_xk
      FROM bc
      JOIN public.fp_farm_bao_cao_so_che_pham_cap p ON p.id_bao_cao = bc.id
     GROUP BY bc.id_chi_nhanh, bc.ngay
  ),
  db_ngay AS (
    SELECT d.id_chi_nhanh, d.ngay, sum(d.tong_so_thung_thuc_te)::numeric AS thung_dk
      FROM public.fp_farm_du_bao_sl_dong_thung d
     WHERE d.id_chi_nhanh = ANY (v_ids) AND d.ngay >= v_tu AND d.ngay < v_den
     GROUP BY d.id_chi_nhanh, d.ngay
  ),
  thu_hoi AS (
    SELECT pn.id_chi_nhanh,
           sum(pn.thung_qd) AS thung_tt,
           sum(dn.thung_dk) AS thung_dk,
           count(*)::integer AS so_ngay
      FROM pc_ngay pn
      JOIN db_ngay dn ON dn.id_chi_nhanh = pn.id_chi_nhanh AND dn.ngay = pn.ngay
     WHERE dn.thung_dk > 0
     GROUP BY pn.id_chi_nhanh
  ),
  xk AS (
    SELECT pn.id_chi_nhanh, sum(pn.kg_xk) AS kg FROM pc_ngay pn GROUP BY pn.id_chi_nhanh
  ),
  buong AS (
    SELECT bc.id_chi_nhanh, sum(ct.gia_tri) AS so_buong, count(DISTINCT bc.id)::integer AS so_ngay
      FROM bc
      LEFT JOIN public.fp_farm_bao_cao_so_che_ct ct ON ct.id_bao_cao = bc.id AND ct.ma_chi_tieu = 'tong_buong_so_che'
     GROUP BY bc.id_chi_nhanh
  ),
  cont AS (
    SELECT k.id_chi_nhanh, count(DISTINCT upper(btrim(k.so_cont)))::integer AS so_cont
      FROM public.fp_farm_dang_ky_nhan_hang k
     WHERE k.id_chi_nhanh = ANY (v_ids) AND k.ngay_dang_ky >= v_tu AND k.ngay_dang_ky < v_den
       AND k.trang_thai <> 'huy' AND COALESCE(btrim(k.so_cont), '') <> ''
     GROUP BY k.id_chi_nhanh
  ),
  pakh_vu AS (
    -- Tháng hiệu lực của (vụ, farm): tháng nhận phản ánh; vụ nhập SAU khi tháng đó đã chốt → tháng nhập.
    SELECT ct.id_chi_nhanh, upper(btrim(h.so_cont)) AS so_cont,
           CASE WHEN c.tg_chot IS NOT NULL AND h.tg_tao > c.tg_chot
                THEN date_trunc('month', h.tg_tao AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                ELSE date_trunc('month', h.ngay_nhan)::date END AS thang_hl
      FROM public.fp_farm_phan_anh_kh h
      JOIN public.fp_farm_phan_anh_kh_ct ct ON ct.id_vu_viec = h.id
      LEFT JOIN LATERAL (
        SELECT max(k.tg_chot) AS tg_chot
          FROM public.fp_farm_kpi_gs_chot k
         WHERE k.thang = date_trunc('month', h.ngay_nhan)::date AND ct.id_chi_nhanh = ANY (k.id_chi_nhanh_ids)
      ) c ON true
     WHERE ct.loai_don_vi = 'farm' AND ct.id_chi_nhanh = ANY (v_ids)
       AND h.ngay_nhan < v_den
  ),
  pakh AS (
    SELECT pv.id_chi_nhanh, count(DISTINCT pv.so_cont)::integer AS so_cont
      FROM pakh_vu pv
     WHERE pv.thang_hl = v_tu
     GROUP BY pv.id_chi_nhanh
  ),
  gscl AS (
    SELECT g.id_chi_nhanh, count(*)::integer AS so_phieu
      FROM public.fp_farm_giam_sat_chat_luong g
     WHERE g.id_chi_nhanh = ANY (v_ids) AND g.ngay >= v_tu AND g.ngay < v_den
       AND g.ket_luan = 'khong_dat' AND g.trang_thai IN ('hoan_thanh', 'da_nop')
     GROUP BY g.id_chi_nhanh
  ),
  loi AS (
    SELECT x.id_chi_nhanh,
           jsonb_object_agg(x.nhom_kpi::text, x.so_lan) AS so_lan,
           jsonb_object_agg(x.nhom_kpi::text, x.tong_tru) AS tong_tru
      FROM (
        SELECT l.id_chi_nhanh, l.nhom_kpi, count(*)::integer AS so_lan, sum(l.muc_tru) AS tong_tru
          FROM public.fp_farm_kpi_gs_loi l
         WHERE l.id_chi_nhanh = ANY (v_ids) AND l.ngay >= v_tu AND l.ngay < v_den
         GROUP BY l.id_chi_nhanh, l.nhom_kpi
      ) x
     GROUP BY x.id_chi_nhanh
  )
  SELECT cn.id,
         COALESCE(buong.so_ngay, 0),
         COALESCE(thu_hoi.thung_tt, 0),
         COALESCE(thu_hoi.thung_dk, 0),
         COALESCE(thu_hoi.so_ngay, 0),
         COALESCE(xk.kg, 0),
         COALESCE(buong.so_buong, 0),
         COALESCE(cont.so_cont, 0),
         COALESCE(pakh.so_cont, 0),
         COALESCE(gscl.so_phieu, 0),
         COALESCE(loi.so_lan, '{}'::jsonb),
         COALESCE(loi.tong_tru, '{}'::jsonb),
         nt.pct_thung_hu_kho,
         nt.pct_vuot_vat_tu
    FROM cn
    LEFT JOIN thu_hoi ON thu_hoi.id_chi_nhanh = cn.id
    LEFT JOIN xk ON xk.id_chi_nhanh = cn.id
    LEFT JOIN buong ON buong.id_chi_nhanh = cn.id
    LEFT JOIN cont ON cont.id_chi_nhanh = cn.id
    LEFT JOIN pakh ON pakh.id_chi_nhanh = cn.id
    LEFT JOIN gscl ON gscl.id_chi_nhanh = cn.id
    LEFT JOIN loi ON loi.id_chi_nhanh = cn.id
    LEFT JOIN public.fp_farm_kpi_gs_nhap_thang nt ON nt.id_chi_nhanh = cn.id AND nt.thang = v_tu;
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_kpi_gs_so_lieu_thang(date, bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_kpi_gs_so_lieu_thang(date, bigint[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.rpc_kpi_gs_chot_thang(
  p_thang date,
  p_id_nhan_vien bigint,
  p_tong_diem numeric,
  p_xep_loai text,
  p_du_lieu jsonb
) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_thang date := date_trunc('month', p_thang)::date;
  v_ids bigint[];
  v_id bigint;
BEGIN
  IF NOT public.fn_la_super_admin() THEN
    RAISE EXCEPTION 'Chỉ super admin mới chốt KPI giám sát.' USING ERRCODE = 'P0001';
  END IF;
  IF p_du_lieu IS NULL OR jsonb_typeof(p_du_lieu) <> 'object' THEN
    RAISE EXCEPTION 'Thiếu dữ liệu bảng KPI để chốt.' USING ERRCODE = 'P0001';
  END IF;
  SELECT array_agg(pc.id_chi_nhanh ORDER BY pc.id_chi_nhanh) INTO v_ids
    FROM public.fp_farm_kpi_gs_phan_cong pc
   WHERE pc.thang = v_thang AND pc.id_nhan_vien = p_id_nhan_vien;
  IF v_ids IS NULL THEN
    RAISE EXCEPTION 'Tháng % giám sát này chưa được phân công nhà sơ chế nào.', to_char(v_thang, 'MM/YYYY')
      USING ERRCODE = 'P0001';
  END IF;
  IF cardinality(v_ids) NOT BETWEEN 2 AND 3 THEN
    RAISE EXCEPTION 'Tháng % giám sát này đang phụ trách % nhà sơ chế — phải giao 2 hoặc 3 nhà sơ chế mới chốt được.',
      to_char(v_thang, 'MM/YYYY'), cardinality(v_ids) USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.fp_farm_kpi_gs_chot WHERE thang = v_thang AND id_nhan_vien = p_id_nhan_vien) THEN
    RAISE EXCEPTION 'KPI tháng % của giám sát này đã chốt rồi.', to_char(v_thang, 'MM/YYYY') USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.fp_farm_kpi_gs_chot (thang, id_nhan_vien, id_chi_nhanh_ids, tong_diem, xep_loai, du_lieu, nguoi_chot)
  VALUES (v_thang, p_id_nhan_vien, v_ids, p_tong_diem, p_xep_loai, p_du_lieu, public.nhan_vien_hien_tai_id())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_kpi_gs_chot_thang(date, bigint, numeric, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_kpi_gs_chot_thang(date, bigint, numeric, text, jsonb) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

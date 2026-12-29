-- =============================================================================
-- 164-dinh-bien-vat-tu-loc-khoang-ngay.sql — Định biên vật tư: lọc theo khoảng ngày [p_tu, p_den]
--
-- Yêu cầu chị Hương 29/12/2026: thay ô chọn tháng bằng chip thời gian chuẩn hệ thống, chọn được
-- Từ ngày – Đến ngày. Số liệu tính đúng trong khoảng ngày chọn (không giới hạn đầu/cuối nếu NULL):
--   - rpc_dinh_bien_kho_ky: tồn đầu = biến động trước p_tu; nhập/chuyển/xuất/kiểm kê trong [p_tu, p_den];
--     tồn cuối = tồn lũy kế đến hết p_den. Cùng luật kho như rpc_dinh_bien_kho_thang (161).
--   - rpc_dinh_bien_san_luong_tu_dong_ky: sản lượng Báo cáo sơ chế trong [p_tu, p_den], tách theo tháng
--     (cột thang) để app áp định mức đúng mốc hiệu lực của từng tháng khi kỳ kéo qua nhiều tháng.
-- Giữ nguyên hai RPC tháng của migration 161 cho bản chưa cập nhật.
--
-- Chạy trước khi deploy frontend. Chạy lại được.
-- Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/164-dinh-bien-vat-tu-loc-khoang-ngay.sql
-- =============================================================================
BEGIN;

-- 1) Biến động kho trong kỳ [p_tu, p_den] --------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_dinh_bien_kho_ky(p_tu date, p_den date, p_chi_nhanh_ids bigint[])
RETURNS TABLE (
    id_chi_nhanh bigint,
    id_dinh_bien_hang_hoa bigint,
    id_vat_tu bigint,
    ton_dau numeric,
    nhap numeric,
    chuyen_den numeric,
    chuyen_di numeric,
    xuat numeric,
    dieu_chinh numeric,
    ton_cuoi numeric
)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  WITH cn AS MATERIALIZED (
    SELECT c.id, c.co_so_che
      FROM fp_var_chi_nhanh c
     WHERE c.id = ANY (p_chi_nhanh_ids)
       AND public.fn_dinh_bien_duoc(c.id, ARRAY['view', 'create', 'update', 'delete'])
  ),
  kho AS MATERIALIZED (
    SELECT k.id, cn.id AS cn, cn.co_so_che FROM fp_mh_danh_sach_kho k JOIN cn ON cn.id = k.chi_nhanh_id
  ),
  dc_sc AS MATERIALIZED (
    SELECT DISTINCT id_phieu_kho_dieu_chinh AS id FROM fp_farm_dot_kiem_ke_pt_chi_tiet WHERE id_phieu_kho_dieu_chinh IS NOT NULL
  ),
  dc_mh AS MATERIALIZED (
    SELECT DISTINCT id_phieu_kho_dieu_chinh AS id FROM fp_mh_dot_kiem_ke_kho_chi_tiet WHERE id_phieu_kho_dieu_chinh IS NOT NULL
  ),
  dong AS MATERIALIZED (
    SELECT 'sc' AS nguon, hh.id AS id_hh, hh.id_vat_tu, p.ngay, p.loai, p.kho_id, p.kho_den_id,
           ct.so_luong * hh.he_so AS sl, dc.id IS NOT NULL AS la_dc
      FROM fp_var_dinh_bien_hang_hoa hh
      JOIN fp_farm_phieu_kho_phan_thuoc_chi_tiet ct ON ct.id_hang_hoa = hh.id_hang_hoa_sc
      JOIN fp_farm_phieu_kho_phan_thuoc p ON p.id = ct.id_phieu_kho
      LEFT JOIN dc_sc dc ON dc.id = p.id
     WHERE p.trang_thai <> 'Không duyệt'
       AND (p_den IS NULL OR p.ngay <= p_den)
    UNION ALL
    SELECT 'mh', hh.id, hh.id_vat_tu, p.ngay, p.loai, p.kho_id, p.kho_den_id, ct.so_luong * hh.he_so, dc.id IS NOT NULL
      FROM fp_var_dinh_bien_hang_hoa hh
      JOIN fp_mh_phieu_kho_chi_tiet ct ON ct.id_hang_hoa = hh.id_hang_hoa_mh
      JOIN fp_mh_phieu_kho p ON p.id = ct.id_phieu_kho
      LEFT JOIN dc_mh dc ON dc.id = p.id
     WHERE btrim(p.trang_thai) <> 'Không duyệt'
       AND (p_den IS NULL OR p.ngay <= p_den)
  ),
  mv AS (
    SELECT k.cn, d.id_hh, d.id_vat_tu,
           (p_tu IS NOT NULL AND d.ngay < p_tu) AS truoc,
           CASE WHEN d.la_dc THEN 'dc' WHEN d.loai = 'nhập' THEN 'nhap' WHEN d.loai = 'xuất' THEN 'xuat' ELSE 'di' END AS kieu,
           CASE WHEN d.loai = 'nhập' THEN d.sl ELSE -d.sl END AS delta
      FROM dong d JOIN kho k ON k.id = d.kho_id AND NOT (d.nguon = 'mh' AND k.co_so_che)
     WHERE d.loai <> 'chuyển' OR d.kho_den_id IS NOT NULL
    UNION ALL
    SELECT k.cn, d.id_hh, d.id_vat_tu, (p_tu IS NOT NULL AND d.ngay < p_tu), 'den', d.sl
      FROM dong d JOIN kho k ON k.id = d.kho_den_id AND NOT (d.nguon = 'mh' AND k.co_so_che)
     WHERE d.loai = 'chuyển'
  )
  SELECT mv.cn, mv.id_hh, mv.id_vat_tu,
         round(COALESCE(sum(mv.delta) FILTER (WHERE mv.truoc), 0), 4),
         round(COALESCE(sum(mv.delta) FILTER (WHERE NOT mv.truoc AND mv.kieu = 'nhap'), 0), 4),
         round(COALESCE(sum(mv.delta) FILTER (WHERE NOT mv.truoc AND mv.kieu = 'den'), 0), 4),
         round(COALESCE(-sum(mv.delta) FILTER (WHERE NOT mv.truoc AND mv.kieu = 'di'), 0), 4),
         round(COALESCE(-sum(mv.delta) FILTER (WHERE NOT mv.truoc AND mv.kieu = 'xuat'), 0), 4),
         round(COALESCE(sum(mv.delta) FILTER (WHERE NOT mv.truoc AND mv.kieu = 'dc'), 0), 4),
         round(COALESCE(sum(mv.delta), 0), 4)
    FROM mv
   GROUP BY mv.cn, mv.id_hh, mv.id_vat_tu;
$$;
COMMENT ON FUNCTION public.rpc_dinh_bien_kho_ky(date, date, bigint[]) IS
  'Định biên vật tư: tồn đầu, nhập, chuyển, xuất, điều chỉnh kiểm kê, tồn cuối trong khoảng ngày [p_tu, p_den] (NULL = không giới hạn) theo chi nhánh × mã hàng đã gắn (ĐVT kho của vật tư)';
REVOKE ALL ON FUNCTION public.rpc_dinh_bien_kho_ky(date, date, bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_dinh_bien_kho_ky(date, date, bigint[]) TO authenticated;

-- 2) Sản lượng tự lấy từ Báo cáo sơ chế trong kỳ, tách theo tháng ----------------------------
CREATE OR REPLACE FUNCTION public.rpc_dinh_bien_san_luong_tu_dong_ky(p_tu date, p_den date, p_chi_nhanh_ids bigint[])
RETURNS TABLE (id_chi_nhanh bigint, id_san_luong bigint, thang date, so_luong numeric)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  WITH bc AS (
    SELECT b.id, b.id_chi_nhanh AS cn, date_trunc('month', b.ngay)::date AS thang
      FROM fp_farm_bao_cao_so_che b
     WHERE b.id_chi_nhanh = ANY (p_chi_nhanh_ids)
       AND (p_tu IS NULL OR b.ngay >= p_tu)
       AND (p_den IS NULL OR b.ngay <= p_den)
       AND public.fn_dinh_bien_duoc(b.id_chi_nhanh, ARRAY['view', 'create', 'update', 'delete'])
  ),
  thung AS (
    SELECT bc.cn, bc.thang, lower(btrim(normalize(p.ten_pham_cap, NFC))) AS ten, p.so_thung,
           (p.ten_pham_cap ~* '18\s*kg' OR p.so_tham_chieu = 18) AS la_18
      FROM bc JOIN fp_farm_bao_cao_so_che_pham_cap p ON p.id_bao_cao = bc.id
     WHERE p.so_thung > 0
  )
  SELECT t.cn, sl.id, t.thang, sum(t.so_thung)
    FROM fp_var_dinh_bien_san_luong sl
    JOIN thung t ON (cardinality(sl.pham_cap) = 0
                     OR t.ten IN (SELECT lower(btrim(normalize(x, NFC))) FROM unnest(sl.pham_cap) x))
                AND (sl.co_thung IS NULL OR (sl.co_thung = 18) = t.la_18)
   WHERE sl.nguon = 'bcsc_thung'
   GROUP BY t.cn, t.thang, sl.id
  UNION ALL
  SELECT bc.cn, sl.id, bc.thang, sum(ct.gia_tri)
    FROM fp_var_dinh_bien_san_luong sl
    CROSS JOIN bc
    JOIN fp_farm_bao_cao_so_che_ct ct ON ct.id_bao_cao = bc.id AND ct.ma_chi_tieu = 'tong_buong_thu_hoach'
   WHERE sl.nguon = 'bcsc_buong_thu_hoach' AND ct.gia_tri IS NOT NULL
   GROUP BY bc.cn, bc.thang, sl.id;
$$;
COMMENT ON FUNCTION public.rpc_dinh_bien_san_luong_tu_dong_ky(date, date, bigint[]) IS
  'Định biên vật tư: sản lượng trong khoảng ngày [p_tu, p_den] (NULL = không giới hạn) tự lấy từ Báo cáo sơ chế, tách theo tháng × chi nhánh × loại sản lượng (bỏ loại nhap_tay)';
REVOKE ALL ON FUNCTION public.rpc_dinh_bien_san_luong_tu_dong_ky(date, date, bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_dinh_bien_san_luong_tu_dong_ky(date, date, bigint[]) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- 166-tien-do-xuat-cont-hoan-thien.sql — bổ sung theo rà soát kế hoạch
--
-- 1. Phân trang/lọc kế hoạch ở server; thêm tổng hợp thẻ chỉ số, nhu cầu và thiếu
--    theo farm để không tải toàn bộ lịch sử kế hoạch/chứng từ về máy.
-- 2. Tồn theo kỳ (đầu kỳ, nhập, chuyển đến, xuất, chuyển đi, cuối kỳ) cho tab Tồn.
-- 3. Tự đối chiếu phiếu xuất đã gắn đăng ký xe vào đúng dòng phân bổ duy nhất.
-- 4. Tra kế hoạch từ vụ phản ánh để quay lại đúng kế hoạch.
-- 5. Chỉ xác nhận xuất thủ công khi chưa gắn đăng ký xe.
--
-- Chạy trước frontend mới:
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/166-tien-do-xuat-cont-hoan-thien.sql
-- =============================================================================
BEGIN;

-- 1) Thiếu theo thứ tự xuất, tính tại từng vị trí kho đang giữ ------------------
CREATE OR REPLACE VIEW public.v_farm_tdxc_thieu WITH (security_invoker = true) AS
WITH stock AS (
  SELECT id_kho, id_hang_hoa, sum(so_luong)::numeric AS ton
    FROM public.v_farm_ton_kho_phan_thuoc GROUP BY id_kho, id_hang_hoa
), req AS (
  SELECT g.id_phan_bo, pb.id_ke_hoach, pb.id_hang_hoa, g.id_kho, g.so_luong,
         sum(g.so_luong) OVER (PARTITION BY g.id_kho, pb.id_hang_hoa
           ORDER BY k.ngay_xuat_du_kien, k.id, pb.id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS luy_ke
    FROM public.v_farm_tdxc_giu_cho g
    JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = g.id_phan_bo
    JOIN public.fp_farm_tdxc_ke_hoach k ON k.id = pb.id_ke_hoach
)
SELECT r.id_phan_bo, r.id_ke_hoach, r.id_hang_hoa, r.id_kho, r.so_luong::numeric(18,4) AS so_luong,
       (GREATEST(0, r.luy_ke - COALESCE(s.ton, 0))
        - GREATEST(0, r.luy_ke - r.so_luong - COALESCE(s.ton, 0)))::numeric(18,4) AS thieu
  FROM req r LEFT JOIN stock s ON s.id_kho = r.id_kho AND s.id_hang_hoa = r.id_hang_hoa;

COMMENT ON VIEW public.v_farm_tdxc_thieu IS
  'Thiếu hàng theo từng phần giữ chỗ (phân bổ × kho đang giữ), ưu tiên ngày xuất dự kiến rồi id kế hoạch';
REVOKE ALL ON TABLE public.v_farm_tdxc_thieu FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.v_farm_tdxc_thieu TO authenticated;

-- Kế hoạch kèm mốc xuất thực tế, tổng nhu cầu, đã xuất kho, còn giữ và thiếu.
CREATE OR REPLACE VIEW public.v_farm_tdxc_ke_hoach_tong WITH (security_invoker = true) AS
WITH cuoi AS (
  SELECT cx.id_ke_hoach, d.tg_ra_thuc_te, d.so_cont
    FROM public.fp_farm_tdxc_chuyen_xe cx
    JOIN public.fp_farm_dang_ky_nhan_hang d ON d.id = cx.id_dang_ky
   WHERE cx.la_chuyen_cuoi
), pb AS (
  SELECT p.id_ke_hoach, sum(p.so_luong) AS nhu_cau, sum(p.da_xuat_kho) AS da_xuat_kho
    FROM public.v_farm_tdxc_phan_bo p GROUP BY p.id_ke_hoach
), th AS (
  SELECT t.id_ke_hoach, sum(t.thieu) AS thieu FROM public.v_farm_tdxc_thieu t GROUP BY t.id_ke_hoach
)
SELECT k.id, k.ngay_xuat_du_kien, k.tuan, k.nam_tuan, k.khach_hang, k.port, k.so_cont, k.kho_chinh_id,
       k.huong_dan, k.ghi_chu, k.trang_thai, k.so_cont_thuc, k.tg_xuat_thuc, k.nguoi_xac_nhan_id,
       k.id_nguoi_tao, k.tg_tao, k.tg_cap_nhat,
       COALESCE(CASE WHEN c.tg_ra_thuc_te IS NOT NULL THEN c.tg_ra_thuc_te END, k.tg_xuat_thuc) AS thuc_xuat_at,
       COALESCE(CASE WHEN c.tg_ra_thuc_te IS NOT NULL THEN c.so_cont END, k.so_cont_thuc) AS thuc_so_cont,
       (COALESCE(CASE WHEN c.tg_ra_thuc_te IS NOT NULL THEN c.tg_ra_thuc_te END, k.tg_xuat_thuc) IS NOT NULL) AS da_xuat,
       COALESCE(pb.nhu_cau, 0)::numeric(18,4) AS nhu_cau,
       COALESCE(pb.da_xuat_kho, 0)::numeric(18,4) AS da_xuat_kho,
       GREATEST(COALESCE(pb.nhu_cau, 0) - COALESCE(pb.da_xuat_kho, 0), 0)::numeric(18,4) AS con_lai,
       COALESCE(th.thieu, 0)::numeric(18,4) AS thieu
  FROM public.fp_farm_tdxc_ke_hoach k
  LEFT JOIN cuoi c ON c.id_ke_hoach = k.id
  LEFT JOIN pb ON pb.id_ke_hoach = k.id
  LEFT JOIN th ON th.id_ke_hoach = k.id;
REVOKE ALL ON TABLE public.v_farm_tdxc_ke_hoach_tong FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.v_farm_tdxc_ke_hoach_tong TO authenticated;

-- 2) RPC chính: lọc/phân trang kế hoạch ở server + tổng hợp tồn ---------------
DROP FUNCTION IF EXISTS public.rpc_tdxc_bang(bigint[]);
CREATE FUNCTION public.rpc_tdxc_bang(
  p_chi_nhanh_ids bigint[] DEFAULT NULL,
  p_query jsonb DEFAULT '{}'::jsonb,
  p_tu date DEFAULT NULL,
  p_den date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_cn bigint[]; v_pa_duoc boolean; v_q jsonb := COALESCE(p_query, '{}'::jsonb);
  v_page integer := GREATEST(1, COALESCE((v_q->>'page')::integer, 1));
  v_size integer := LEAST(500, GREATEST(1, COALESCE((v_q->>'pageSize')::integer, 25)));
  v_all boolean := COALESCE((v_q->>'all')::boolean, false);
  v_search text := btrim(COALESCE(v_q->>'search', ''));
  v_farm bigint := NULLIF(v_q->>'chi_nhanh_id', '')::bigint;
  v_tu date := NULLIF(v_q->>'tu', '')::date;
  v_den date := NULLIF(v_q->>'den', '')::date;
  v_tt text := COALESCE(v_q->>'trang_thai', '');
  v_chi_thieu boolean := COALESCE((v_q->>'chi_thieu')::boolean, false);
  v_id bigint := NULLIF(v_q->>'id', '')::bigint;
  v_like text := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_ids bigint[] := '{}'; v_ds jsonb := '[]'; v_total integer := 0; v_tong_hop jsonb;
  v_kq jsonb; v_tmy date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
BEGIN
  IF NOT public.fn_co_quyen_module('quan-ly-nha-so-che/tien-do-xuat-cont', ARRAY['view','admin','all']) THEN
    RAISE EXCEPTION 'Không có quyền xem Tiến độ xuất cont.' USING ERRCODE = '42501';
  END IF;
  v_pa_duoc := public.fn_co_quyen_module('quan-ly-nha-so-che/phan-anh-khach-hang', ARRAY['view','admin','all']);
  SELECT COALESCE(array_agg(c.id ORDER BY c.id), '{}') INTO v_cn
    FROM public.fp_var_chi_nhanh c
   WHERE public.fn_tdxc_duoc(c.id, ARRAY['view']) AND (p_chi_nhanh_ids IS NULL OR c.id = ANY (p_chi_nhanh_ids));
  IF cardinality(v_cn) = 0 THEN
    RETURN jsonb_build_object('chi_nhanh','[]'::jsonb,'kho','[]'::jsonb,'hang_hoa','[]'::jsonb,
      'ke_hoach','[]'::jsonb,'phan_bo','[]'::jsonb,'giu_cho','[]'::jsonb,'chung_tu','[]'::jsonb,
      'chuyen_xe','[]'::jsonb,'dang_ky','[]'::jsonb,'xuat_hien','[]'::jsonb,'phieu','[]'::jsonb,
      'phan_anh','[]'::jsonb,'lien_ket_pa','[]'::jsonb,'ton','[]'::jsonb,'ton_ky','[]'::jsonb,
      'thieu_pb','[]'::jsonb,'nhu_cau','[]'::jsonb,'thieu_ton','[]'::jsonb,'tong',0,'tong_hop',jsonb_build_object(
        'tong_cont',0,'tong_nhu_cau',0,'sap_xuat_cont',0,'da_xuat_cont',0,'da_xuat_kho',0,
        'canh_bao_cont',0,'thieu',0));
  END IF;

  -- Tổng hợp thẻ chỉ số: theo phạm vi farm đang chọn, không phụ thuộc ô tìm/ngày/trạng thái.
  WITH nhom AS (
    SELECT k.id FROM public.v_farm_tdxc_ke_hoach_tong k
     WHERE EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_bo pb
                    WHERE pb.id_ke_hoach = k.id AND pb.id_chi_nhanh = ANY (v_cn)
                      AND (v_farm IS NULL OR pb.id_chi_nhanh = v_farm))
  )
  SELECT jsonb_build_object(
    'tong_cont', COALESCE(sum(k.so_cont), 0),
    'tong_nhu_cau', COALESCE(sum(k.nhu_cau), 0),
    'sap_xuat_cont', COALESCE(sum(k.so_cont) FILTER (WHERE NOT k.da_xuat AND k.ngay_xuat_du_kien BETWEEN v_tmy AND v_tmy + 6), 0),
    'da_xuat_cont', COALESCE(sum(k.so_cont) FILTER (WHERE k.da_xuat), 0),
    'da_xuat_kho', COALESCE(sum(k.da_xuat_kho) FILTER (WHERE k.da_xuat), 0),
    'canh_bao_cont', count(*) FILTER (WHERE k.thieu > 0),
    'thieu', COALESCE(sum(k.thieu), 0)
  ) INTO v_tong_hop
    FROM public.v_farm_tdxc_ke_hoach_tong k WHERE k.id IN (SELECT id FROM nhom);

  -- Đếm tổng theo bộ lọc bảng.
  WITH page AS (
    SELECT k.* FROM public.v_farm_tdxc_ke_hoach_tong k
     WHERE EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_bo pb
                    WHERE pb.id_ke_hoach = k.id AND pb.id_chi_nhanh = ANY (v_cn)
                      AND (v_farm IS NULL OR pb.id_chi_nhanh = v_farm))
       AND (v_id IS NULL OR k.id = v_id)
       AND (v_tu IS NULL OR k.ngay_xuat_du_kien >= v_tu)
       AND (v_den IS NULL OR k.ngay_xuat_du_kien <= v_den)
       AND (v_tt = '' OR (v_tt = 'da_xuat' AND k.da_xuat)
            OR (v_tt <> 'da_xuat' AND NOT k.da_xuat AND k.trang_thai = v_tt))
       AND (NOT v_chi_thieu OR k.thieu > 0)
       AND (v_search = '' OR k.khach_hang ILIKE v_like OR COALESCE(k.port, '') ILIKE v_like
            OR k.id::text ILIKE v_like OR COALESCE(k.thuc_so_cont, '') ILIKE v_like
            OR COALESCE(k.huong_dan, '') ILIKE v_like
            OR EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_anh lk
                        JOIN public.fp_farm_phan_anh_kh pa ON pa.id = lk.id_vu_viec
                       WHERE lk.id_ke_hoach = k.id AND pa.ma_vu_viec ILIKE v_like)
            OR EXISTS (SELECT 1 FROM public.fp_farm_tdxc_chuyen_xe cx
                        JOIN public.fp_farm_dang_ky_nhan_hang d ON d.id = cx.id_dang_ky
                       WHERE cx.id_ke_hoach = k.id AND COALESCE(d.so_cont, '') ILIKE v_like))
  ) SELECT count(*) INTO v_total FROM page;

  -- Trang hiện tại (hoặc toàn bộ khi xuất file).
  WITH page AS (
    SELECT k.* FROM public.v_farm_tdxc_ke_hoach_tong k
     WHERE EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_bo pb
                    WHERE pb.id_ke_hoach = k.id AND pb.id_chi_nhanh = ANY (v_cn)
                      AND (v_farm IS NULL OR pb.id_chi_nhanh = v_farm))
       AND (v_id IS NULL OR k.id = v_id)
       AND (v_tu IS NULL OR k.ngay_xuat_du_kien >= v_tu)
       AND (v_den IS NULL OR k.ngay_xuat_du_kien <= v_den)
       AND (v_tt = '' OR (v_tt = 'da_xuat' AND k.da_xuat)
            OR (v_tt <> 'da_xuat' AND NOT k.da_xuat AND k.trang_thai = v_tt))
       AND (NOT v_chi_thieu OR k.thieu > 0)
       AND (v_search = '' OR k.khach_hang ILIKE v_like OR COALESCE(k.port, '') ILIKE v_like
            OR k.id::text ILIKE v_like OR COALESCE(k.thuc_so_cont, '') ILIKE v_like
            OR COALESCE(k.huong_dan, '') ILIKE v_like
            OR EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_anh lk
                        JOIN public.fp_farm_phan_anh_kh pa ON pa.id = lk.id_vu_viec
                       WHERE lk.id_ke_hoach = k.id AND pa.ma_vu_viec ILIKE v_like)
            OR EXISTS (SELECT 1 FROM public.fp_farm_tdxc_chuyen_xe cx
                        JOIN public.fp_farm_dang_ky_nhan_hang d ON d.id = cx.id_dang_ky
                       WHERE cx.id_ke_hoach = k.id AND COALESCE(d.so_cont, '') ILIKE v_like))
     ORDER BY k.ngay_xuat_du_kien DESC, k.id DESC
     LIMIT CASE WHEN v_all THEN NULL ELSE v_size END
     OFFSET CASE WHEN v_all THEN 0 ELSE (v_page - 1) * v_size END
  )
  SELECT COALESCE(array_agg(id), '{}'), COALESCE(jsonb_agg(to_jsonb(page) ORDER BY ngay_xuat_du_kien DESC, id DESC), '[]'::jsonb)
    INTO v_ids, v_ds FROM page;

  SELECT jsonb_build_object(
    'chi_nhanh', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'ten',c.ten_chi_nhanh,'ma',c.ma_chi_nhanh,
        'co_so_che',COALESCE(c.co_so_che,true),'trang_thai',c.trang_thai,
        'sua_duoc',public.fn_tdxc_duoc(c.id,ARRAY['create']),
        'cap_nhat_duoc',public.fn_tdxc_duoc(c.id,ARRAY['update']),
        'xoa_duoc',public.fn_tdxc_duoc(c.id,ARRAY['delete'])) ORDER BY c.ma_chi_nhanh),'[]'::jsonb)
        FROM public.fp_var_chi_nhanh c WHERE c.id = ANY (v_cn)),
    'kho', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',k.id,'chi_nhanh_id',k.chi_nhanh_id,'ma',k.ma_kho,'ten',k.ten_kho)
        ORDER BY k.chi_nhanh_id,k.ten_kho),'[]'::jsonb) FROM public.fp_mh_danh_sach_kho k
        WHERE k.chi_nhanh_id = ANY (v_cn) AND COALESCE(k.trang_thai,'') <> 'Ngừng hoạt động'),
    'hang_hoa', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',h.id,'ma',h.ma_hang_hoa,'ten',h.ten_hang_hoa,
        'pham_cap',h.pham_cap,'dvt',h.dvt) ORDER BY h.pham_cap,h.ma_hang_hoa),'[]'::jsonb)
        FROM public.fp_farm_danh_sach_hang_hoa h WHERE public.fn_tdxc_la_thanh_pham(h.id)),
    'ke_hoach', v_ds,
    'phan_bo', (SELECT COALESCE(jsonb_agg(to_jsonb(pb) ORDER BY pb.id_ke_hoach,pb.id_hang_hoa,pb.id_chi_nhanh,pb.id_kho),'[]'::jsonb)
        FROM public.v_farm_tdxc_phan_bo pb WHERE pb.id_ke_hoach = ANY (v_ids) AND pb.id_chi_nhanh = ANY (v_cn)),
    'giu_cho', (SELECT COALESCE(jsonb_agg(to_jsonb(g) ORDER BY g.id_phan_bo,g.id_kho),'[]'::jsonb)
        FROM public.v_farm_tdxc_giu_cho g JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = g.id_phan_bo
        WHERE pb.id_ke_hoach = ANY (v_ids) AND pb.id_chi_nhanh = ANY (v_cn)),
    'chung_tu', (SELECT COALESCE(jsonb_agg(to_jsonb(ct) ORDER BY ct.id),'[]'::jsonb)
        FROM public.fp_farm_tdxc_chung_tu ct JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = ct.id_phan_bo
        WHERE pb.id_ke_hoach = ANY (v_ids) AND pb.id_chi_nhanh = ANY (v_cn)),
    'chuyen_xe', (SELECT COALESCE(jsonb_agg(to_jsonb(cx)),'[]'::jsonb) FROM public.fp_farm_tdxc_chuyen_xe cx
        WHERE cx.id_ke_hoach = ANY (v_ids)
          AND EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_bo pb WHERE pb.id_ke_hoach = cx.id_ke_hoach AND pb.id_chi_nhanh = ANY (v_cn))),
    'dang_ky', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',d.id,'id_chi_nhanh',d.id_chi_nhanh,
        'ten_chi_nhanh',cn.ten_chi_nhanh,'so_cont',d.so_cont,'so_xe',d.so_xe,'khach_hang',d.khach_hang,
        'ngay_dang_ky',d.ngay_dang_ky,'trang_thai',d.trang_thai,'tg_ra_thuc_te',d.tg_ra_thuc_te)
        ORDER BY d.ngay_dang_ky DESC,d.id DESC),'[]'::jsonb)
        FROM public.fp_farm_dang_ky_nhan_hang d JOIN public.fp_var_chi_nhanh cn ON cn.id = d.id_chi_nhanh
        WHERE d.id IN (SELECT cx.id_dang_ky FROM public.fp_farm_tdxc_chuyen_xe cx WHERE cx.id_ke_hoach = ANY (v_ids))),
    'xuat_hien', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id_dang_ky',x.id_phieu,'id_hang_hoa',x.id_hang_hoa,'so_luong',x.so_luong)),'[]'::jsonb)
        FROM (SELECT d.id AS id_phieu, h.id AS id_hang_hoa, sum(ct.so_luong) AS so_luong
                FROM public.fp_farm_dang_ky_nhan_hang d
                JOIN public.fp_farm_dang_ky_nhan_hang_ct ct ON ct.id_phieu = d.id
                JOIN public.fp_farm_giam_sat_chat_luong gs ON gs.id = ct.id_phieu_gscl
                JOIN public.fp_farm_danh_sach_hang_hoa h ON h.id = gs.id_hang_hoa
               WHERE d.id IN (SELECT cx.id_dang_ky FROM public.fp_farm_tdxc_chuyen_xe cx WHERE cx.id_ke_hoach = ANY (v_ids))
                 AND d.trang_thai <> 'huy' GROUP BY d.id,h.id) x),
    'phieu', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',p.id,'so_phieu',p.so_phieu,'ngay',p.ngay,
        'loai',p.loai,'trang_thai',p.trang_thai,'kho_id',p.kho_id,'kho_den_id',p.kho_den_id,
        'id_dang_ky',p.id_dang_ky_nhan_hang,'ten_kho',k.ten_kho,'ten_kho_den',kd.ten_kho,
        'dong',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id_hang_hoa',ct.id_hang_hoa,'so_luong',ct.sl)),'[]'::jsonb)
          FROM (SELECT id_hang_hoa,sum(so_luong) sl FROM public.fp_farm_phieu_kho_phan_thuoc_chi_tiet
                 WHERE id_phieu_kho = p.id GROUP BY id_hang_hoa) ct
          JOIN public.fp_farm_danh_sach_hang_hoa hh ON hh.id = ct.id_hang_hoa WHERE public.fn_tdxc_la_thanh_pham(hh.id)))
        ORDER BY p.ngay DESC,p.id DESC),'[]'::jsonb)
        FROM public.fp_farm_phieu_kho_phan_thuoc p JOIN public.fp_mh_danh_sach_kho k ON k.id = p.kho_id
        LEFT JOIN public.fp_mh_danh_sach_kho kd ON kd.id = p.kho_den_id
        WHERE p.id IN (SELECT ct.id_phieu_kho FROM public.fp_farm_tdxc_chung_tu ct
                         JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = ct.id_phan_bo WHERE pb.id_ke_hoach = ANY (v_ids))),
    'phan_anh', CASE WHEN NOT v_pa_duoc THEN '[]'::jsonb ELSE (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id',pa.id,'ma_vu_viec',pa.ma_vu_viec,'so_cont',pa.so_cont,
          'ngay_nhan',pa.ngay_nhan,'ngay_xuat_cont',pa.ngay_xuat_cont,'khach_hang',pa.khach_hang,
          'trang_thai',pa.trang_thai,'mo_ta',pa.mo_ta,'farm_dong',pa.farm_dong,'pham_cap',pa.pham_cap)
          ORDER BY pa.ngay_nhan DESC,pa.id DESC),'[]'::jsonb)
        FROM public.fp_farm_phan_anh_kh pa
        WHERE EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_anh lk WHERE lk.id_vu_viec = pa.id AND lk.id_ke_hoach = ANY (v_ids))
           OR (btrim(pa.so_cont) <> '' AND EXISTS (
                SELECT 1 FROM public.fp_farm_tdxc_chuyen_xe cx
                JOIN public.fp_farm_dang_ky_nhan_hang d ON d.id = cx.id_dang_ky
                WHERE cx.id_ke_hoach = ANY (v_ids) AND btrim(d.so_cont) <> ''
                  AND upper(btrim(d.so_cont)) = upper(btrim(pa.so_cont))))) END,
    'lien_ket_pa', CASE WHEN NOT v_pa_duoc THEN '[]'::jsonb ELSE (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id_ke_hoach',lk.id_ke_hoach,'id_vu_viec',lk.id_vu_viec)),'[]'::jsonb)
        FROM public.fp_farm_tdxc_phan_anh lk WHERE lk.id_ke_hoach = ANY (v_ids)) END,
    'ton', (SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id_chi_nhanh,t.id_hang_hoa,t.id_kho),'[]'::jsonb)
        FROM public.v_farm_tdxc_ton t WHERE t.id_chi_nhanh = ANY (v_cn)),
    'ton_ky', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id_kho',x.id_kho,'id_hang_hoa',x.id_hang_hoa,
        'ton_dau',x.ton_dau,'nhap',x.nhap,'xuat',x.xuat,'chuyen_den',x.chuyen_den,'chuyen_di',x.chuyen_di,'ton_cuoi',x.ton_cuoi)
        ORDER BY x.id_kho,x.id_hang_hoa),'[]'::jsonb)
        FROM public.rpc_farm_ton_kho_pt_theo_ky(p_tu,p_den,false) x
        JOIN public.fp_mh_danh_sach_kho k ON k.id = x.id_kho WHERE k.chi_nhanh_id = ANY (v_cn)),
    'thieu_pb', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id_phan_bo',t.id_phan_bo,'thieu',t.thieu)),'[]'::jsonb)
        FROM public.v_farm_tdxc_thieu t JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = t.id_phan_bo
        WHERE pb.id_ke_hoach = ANY (v_ids) AND pb.id_chi_nhanh = ANY (v_cn) AND t.thieu > 0),
    'nhu_cau', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id_chi_nhanh',t.id_chi_nhanh,'id_hang_hoa',t.id_hang_hoa,'so_luong',t.giu_cho)),'[]'::jsonb)
        FROM public.v_farm_tdxc_ton t WHERE t.id_chi_nhanh = ANY (v_cn) AND t.giu_cho > 0),
    'thieu_ton', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id_chi_nhanh',k.chi_nhanh_id,'id_hang_hoa',t.id_hang_hoa,'thieu',t.thieu)),'[]'::jsonb)
        FROM (SELECT t.id_kho, t.id_hang_hoa, sum(t.thieu) thieu FROM public.v_farm_tdxc_thieu t WHERE t.thieu > 0 GROUP BY t.id_kho,t.id_hang_hoa) t
        JOIN public.fp_mh_danh_sach_kho k ON k.id = t.id_kho WHERE k.chi_nhanh_id = ANY (v_cn)),
    'tong', v_total,
    'tong_hop', v_tong_hop
  ) INTO v_kq;
  RETURN v_kq;
END; $$;
COMMENT ON FUNCTION public.rpc_tdxc_bang(bigint[], jsonb, date, date) IS
  'Tiến độ xuất cont: lọc/phân trang kế hoạch ở server, tổng hợp tồn hiện tại và tồn theo kỳ';
REVOKE ALL ON FUNCTION public.rpc_tdxc_bang(bigint[], jsonb, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_bang(bigint[], jsonb, date, date) TO authenticated;

-- 3) Dữ liệu chọn xe/phiếu của một kế hoạch (cửa sổ thời gian, không tải cả lịch sử) ----
CREATE OR REPLACE FUNCTION public.rpc_tdxc_lua_chon(p_id_ke_hoach bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_cn bigint[]; v_ngay date; v_kq jsonb;
BEGIN
  IF NOT public.fn_co_quyen_module('quan-ly-nha-so-che/tien-do-xuat-cont', ARRAY['view','admin','all'])
     OR NOT public.fn_tdxc_ke_hoach_duoc(p_id_ke_hoach, ARRAY['view']) THEN
    RAISE EXCEPTION 'Không có quyền xem lựa chọn chứng từ của kế hoạch này.' USING ERRCODE = '42501';
  END IF;
  SELECT ngay_xuat_du_kien INTO v_ngay FROM public.fp_farm_tdxc_ke_hoach WHERE id = p_id_ke_hoach;
  SELECT COALESCE(array_agg(c.id ORDER BY c.id), '{}') INTO v_cn FROM public.fp_var_chi_nhanh c
   WHERE public.fn_tdxc_duoc(c.id, ARRAY['view']);
  SELECT jsonb_build_object(
    'dang_ky', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',d.id,'id_chi_nhanh',d.id_chi_nhanh,
        'ten_chi_nhanh',cn.ten_chi_nhanh,'so_cont',d.so_cont,'so_xe',d.so_xe,'khach_hang',d.khach_hang,
        'ngay_dang_ky',d.ngay_dang_ky,'trang_thai',d.trang_thai,'tg_ra_thuc_te',d.tg_ra_thuc_te)
        ORDER BY d.ngay_dang_ky DESC,d.id DESC),'[]'::jsonb)
        FROM public.fp_farm_dang_ky_nhan_hang d JOIN public.fp_var_chi_nhanh cn ON cn.id = d.id_chi_nhanh
        WHERE d.trang_thai <> 'huy' AND (
          d.id IN (SELECT cx.id_dang_ky FROM public.fp_farm_tdxc_chuyen_xe cx WHERE cx.id_ke_hoach = p_id_ke_hoach)
          OR (d.id_chi_nhanh = ANY (v_cn) AND d.ngay_dang_ky BETWEEN v_ngay - 180 AND v_ngay + 180))
        LIMIT 600),
    'phieu', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',p.id,'so_phieu',p.so_phieu,'ngay',p.ngay,
        'loai',p.loai,'trang_thai',p.trang_thai,'kho_id',p.kho_id,'kho_den_id',p.kho_den_id,
        'id_dang_ky',p.id_dang_ky_nhan_hang,'ten_kho',k.ten_kho,'ten_kho_den',kd.ten_kho,
        'dong',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id_hang_hoa',ct.id_hang_hoa,'so_luong',ct.sl)),'[]'::jsonb)
          FROM (SELECT id_hang_hoa,sum(so_luong) sl FROM public.fp_farm_phieu_kho_phan_thuoc_chi_tiet
                 WHERE id_phieu_kho = p.id GROUP BY id_hang_hoa) ct
          JOIN public.fp_farm_danh_sach_hang_hoa hh ON hh.id = ct.id_hang_hoa WHERE public.fn_tdxc_la_thanh_pham(hh.id)))
        ORDER BY p.ngay DESC,p.id DESC),'[]'::jsonb)
        FROM public.fp_farm_phieu_kho_phan_thuoc p JOIN public.fp_mh_danh_sach_kho k ON k.id = p.kho_id
        LEFT JOIN public.fp_mh_danh_sach_kho kd ON kd.id = p.kho_den_id
        WHERE p.trang_thai <> 'Không duyệt' AND (k.chi_nhanh_id = ANY (v_cn) OR kd.chi_nhanh_id = ANY (v_cn))
          AND (p.id IN (SELECT ct.id_phieu_kho FROM public.fp_farm_tdxc_chung_tu ct
                          JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id = ct.id_phan_bo WHERE pb.id_ke_hoach = p_id_ke_hoach)
               OR (p.ngay BETWEEN v_ngay - 90 AND v_ngay + 90 AND (p.loai = 'xuất' OR p.loai = 'chuyển'))
               OR p.id_dang_ky_nhan_hang IN (SELECT cx.id_dang_ky FROM public.fp_farm_tdxc_chuyen_xe cx WHERE cx.id_ke_hoach = p_id_ke_hoach))
        LIMIT 400)
  ) INTO v_kq;
  RETURN v_kq;
END; $$;
REVOKE ALL ON FUNCTION public.rpc_tdxc_lua_chon(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_lua_chon(bigint) TO authenticated;

-- 4) Tự gắn phiếu xuất đã sinh từ đăng ký xe vào phân bổ duy nhất phù hợp -----------
CREATE OR REPLACE FUNCTION public.rpc_tdxc_doi_chieu_phieu_xe(p_id_ke_hoach bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  r record; v_pb bigint; v_so_pb integer; v_giu numeric; v_tong numeric; v_da numeric;
  v_sl numeric; v_link numeric; v_da_gan integer := 0; v_bo_qua integer := 0;
BEGIN
  IF NOT public.fn_tdxc_ke_hoach_duoc(p_id_ke_hoach, ARRAY['update']) THEN
    RAISE EXCEPTION 'Không có quyền tự đối chiếu phiếu cho kế hoạch này.' USING ERRCODE = '42501';
  END IF;
  FOR r IN
    SELECT p.id AS id_phieu, p.kho_id, d.id_hang_hoa, d.tong
      FROM public.fp_farm_phieu_kho_phan_thuoc p
      JOIN public.fp_farm_dang_ky_nhan_hang dk ON dk.id = p.id_dang_ky_nhan_hang AND dk.trang_thai <> 'huy'
      JOIN public.fp_farm_tdxc_chuyen_xe cx ON cx.id_dang_ky = dk.id AND cx.id_ke_hoach = p_id_ke_hoach
      JOIN LATERAL (SELECT ct.id_hang_hoa, sum(ct.so_luong) AS tong
                      FROM public.fp_farm_phieu_kho_phan_thuoc_chi_tiet ct
                      JOIN public.fp_farm_danh_sach_hang_hoa hh ON hh.id = ct.id_hang_hoa
                     WHERE ct.id_phieu_kho = p.id AND public.fn_tdxc_la_thanh_pham(hh.id)
                     GROUP BY ct.id_hang_hoa) d ON true
     WHERE p.loai = 'xuất' AND p.trang_thai <> 'Không duyệt'
     ORDER BY p.id, d.id_hang_hoa
  LOOP
    SELECT COALESCE(sum(so_luong), 0) INTO v_da FROM public.fp_farm_tdxc_chung_tu
     WHERE loai = 'xuat' AND id_phieu_kho = r.id_phieu AND id_hang_hoa = r.id_hang_hoa;
    v_sl := r.tong - v_da;
    IF v_sl <= 0 THEN CONTINUE; END IF;
    SELECT count(*), min(pb.id) INTO v_so_pb, v_pb
      FROM public.fp_farm_tdxc_phan_bo pb
     WHERE pb.id_ke_hoach = p_id_ke_hoach AND pb.id_hang_hoa = r.id_hang_hoa
       AND EXISTS (SELECT 1 FROM public.v_farm_tdxc_giu_cho g WHERE g.id_phan_bo = pb.id
                     AND g.id_kho = r.kho_id AND g.so_luong > 0);
    IF v_so_pb <> 1 THEN v_bo_qua := v_bo_qua + 1; CONTINUE; END IF;
    SELECT g.so_luong INTO v_giu FROM public.v_farm_tdxc_giu_cho g WHERE g.id_phan_bo = v_pb AND g.id_kho = r.kho_id;
    v_link := LEAST(v_sl, COALESCE(v_giu, 0));
    IF v_link <= 0 THEN v_bo_qua := v_bo_qua + 1; CONTINUE; END IF;
    BEGIN
      PERFORM public.rpc_tdxc_gan_chung_tu(v_pb, 'xuat', r.id_phieu, r.kho_id, v_link);
      v_da_gan := v_da_gan + 1;
    EXCEPTION WHEN OTHERS THEN
      v_bo_qua := v_bo_qua + 1;
    END;
  END LOOP;
  RETURN jsonb_build_object('da_gan', v_da_gan, 'bo_qua', v_bo_qua);
END; $$;
COMMENT ON FUNCTION public.rpc_tdxc_doi_chieu_phieu_xe(bigint) IS
  'Tự gắn phiếu xuất (sinh từ đăng ký xe đã gắn kế hoạch) khi chỉ có một phân bổ phù hợp; còn lại để người dùng chọn tay';
REVOKE ALL ON FUNCTION public.rpc_tdxc_doi_chieu_phieu_xe(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_doi_chieu_phieu_xe(bigint) TO authenticated;

-- 5) Tra kế hoạch từ vụ phản ánh để quay lại đúng chuyến ---------------------------
CREATE OR REPLACE FUNCTION public.rpc_tdxc_ke_hoach_cua_phan_anh(p_id_vu_viec bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_cn bigint[]; v_cont text; v_kq jsonb;
BEGIN
  IF NOT public.fn_co_quyen_module('quan-ly-nha-so-che/tien-do-xuat-cont', ARRAY['view','admin','all'])
     OR NOT public.fn_co_quyen_module('quan-ly-nha-so-che/phan-anh-khach-hang', ARRAY['view','admin','all']) THEN
    RAISE EXCEPTION 'Không có quyền xem kế hoạch liên quan phản ánh.' USING ERRCODE = '42501';
  END IF;
  SELECT so_cont INTO v_cont FROM public.fp_farm_phan_anh_kh WHERE id = p_id_vu_viec;
  SELECT COALESCE(array_agg(c.id ORDER BY c.id), '{}') INTO v_cn FROM public.fp_var_chi_nhanh c
   WHERE public.fn_tdxc_duoc(c.id, ARRAY['view']);
  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.ngay DESC, x.id DESC), '[]'::jsonb) INTO v_kq
    FROM (
      SELECT DISTINCT k.id, k.ngay_xuat_du_kien AS ngay,
             jsonb_build_object('id', k.id, 'ngay_xuat_du_kien', k.ngay_xuat_du_kien,
               'khach_hang', k.khach_hang, 'port', k.port, 'so_cont', k.so_cont,
               'trang_thai', k.trang_thai, 'thuc_so_cont', k.thuc_so_cont) AS j
        FROM public.v_farm_tdxc_ke_hoach_tong k
        JOIN public.fp_farm_tdxc_phan_bo pb ON pb.id_ke_hoach = k.id AND pb.id_chi_nhanh = ANY (v_cn)
       WHERE EXISTS (SELECT 1 FROM public.fp_farm_tdxc_phan_anh lk
                      WHERE lk.id_ke_hoach = k.id AND lk.id_vu_viec = p_id_vu_viec)
          OR EXISTS (SELECT 1 FROM public.fp_farm_tdxc_chuyen_xe cx
                      JOIN public.fp_farm_dang_ky_nhan_hang d ON d.id = cx.id_dang_ky
                     WHERE cx.id_ke_hoach = k.id AND btrim(COALESCE(v_cont, '')) <> ''
                       AND btrim(d.so_cont) <> '' AND upper(btrim(d.so_cont)) = upper(btrim(v_cont)))
    ) x;
  RETURN v_kq;
END; $$;
REVOKE ALL ON FUNCTION public.rpc_tdxc_ke_hoach_cua_phan_anh(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_ke_hoach_cua_phan_anh(bigint) TO authenticated;

-- 5b) Lịch sử kho của đúng kho × mã trong kỳ (gồm cả phiếu kho chưa gắn kế hoạch) ----
CREATE OR REPLACE FUNCTION public.rpc_tdxc_lich_su_kho(
  p_id_kho bigint, p_id_hang_hoa bigint, p_tu date DEFAULT NULL, p_den date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_cn bigint; v_kq jsonb;
BEGIN
  IF NOT public.fn_co_quyen_module('quan-ly-nha-so-che/tien-do-xuat-cont', ARRAY['view','admin','all']) THEN
    RAISE EXCEPTION 'Không có quyền xem lịch sử kho.' USING ERRCODE = '42501';
  END IF;
  SELECT k.chi_nhanh_id INTO v_cn FROM public.fp_mh_danh_sach_kho k WHERE k.id = p_id_kho;
  IF v_cn IS NULL OR NOT public.fn_tdxc_duoc(v_cn, ARRAY['view']) THEN
    RAISE EXCEPTION 'Không có quyền xem kho này.' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', x.id, 'so_phieu', x.so_phieu, 'ngay', x.ngay, 'loai', x.loai, 'trang_thai', x.trang_thai,
    'kho_id', x.kho_id, 'kho_den_id', x.kho_den_id, 'ten_kho', x.ten_kho, 'ten_kho_den', x.ten_kho_den,
    'huong', x.huong, 'so_luong', x.so_luong) ORDER BY x.ngay DESC, x.id DESC), '[]'::jsonb) INTO v_kq
    FROM (
      SELECT p.id, p.so_phieu, p.ngay, p.loai, p.trang_thai, p.kho_id, p.kho_den_id, k.ten_kho, kd.ten_kho AS ten_kho_den,
             CASE WHEN p.kho_id = p_id_kho AND p.kho_den_id = p_id_kho THEN 'tai'
                  WHEN p.kho_id = p_id_kho AND p.loai = 'chuyển' THEN 'di'
                  WHEN p.kho_den_id = p_id_kho AND p.loai = 'chuyển' THEN 'den' ELSE 'tai' END AS huong,
             sum(ct.so_luong) AS so_luong
        FROM public.fp_farm_phieu_kho_phan_thuoc p
        JOIN public.fp_farm_phieu_kho_phan_thuoc_chi_tiet ct ON ct.id_phieu_kho = p.id AND ct.id_hang_hoa = p_id_hang_hoa
        LEFT JOIN public.fp_mh_danh_sach_kho k ON k.id = p.kho_id
        LEFT JOIN public.fp_mh_danh_sach_kho kd ON kd.id = p.kho_den_id
       WHERE p.trang_thai <> 'Không duyệt' AND (p.kho_id = p_id_kho OR p.kho_den_id = p_id_kho)
         AND (p_tu IS NULL OR p.ngay >= p_tu) AND (p_den IS NULL OR p.ngay <= p_den)
       GROUP BY p.id, p.so_phieu, p.ngay, p.loai, p.trang_thai, p.kho_id, p.kho_den_id, k.ten_kho, kd.ten_kho
       ORDER BY p.ngay DESC, p.id DESC LIMIT 500
    ) x;
  RETURN v_kq;
END; $$;
REVOKE ALL ON FUNCTION public.rpc_tdxc_lich_su_kho(bigint, bigint, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_lich_su_kho(bigint, bigint, date, date) TO authenticated;

-- 6) Xác nhận xuất thủ công chỉ khi chưa gắn đăng ký xe -------------------------
CREATE OR REPLACE FUNCTION public.rpc_tdxc_xac_nhan_xuat(p_id bigint, p_so_cont text, p_thoi_diem timestamptz DEFAULT now())
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.fn_tdxc_ke_hoach_duoc(p_id, ARRAY['update']) THEN
    RAISE EXCEPTION 'Không có quyền xác nhận xuất kế hoạch này.' USING ERRCODE = '42501';
  END IF;
  IF p_so_cont IS NULL AND p_thoi_diem IS NULL THEN
    UPDATE public.fp_farm_tdxc_ke_hoach SET so_cont_thuc = NULL, tg_xuat_thuc = NULL, nguoi_xac_nhan_id = NULL WHERE id = p_id;
  ELSE
    IF p_thoi_diem IS NULL OR btrim(COALESCE(p_so_cont, '')) = '' THEN
      RAISE EXCEPTION 'Cần số cont thực tế và thời điểm xuất.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.fp_farm_tdxc_chuyen_xe WHERE id_ke_hoach = p_id) THEN
      RAISE EXCEPTION 'Kế hoạch đã gắn đăng ký xe: dùng chuyến cuối ra cổng hoặc gỡ chuyến trước khi xác nhận thủ công.';
    END IF;
    UPDATE public.fp_farm_tdxc_ke_hoach SET so_cont_thuc = upper(btrim(p_so_cont)), tg_xuat_thuc = p_thoi_diem,
      nguoi_xac_nhan_id = public.nhan_vien_hien_tai_id() WHERE id = p_id;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy kế hoạch.'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.rpc_tdxc_xac_nhan_xuat(bigint, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_tdxc_xac_nhan_xuat(bigint, text, timestamptz) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

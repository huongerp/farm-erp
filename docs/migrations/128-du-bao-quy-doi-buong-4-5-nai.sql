-- =============================================================================
-- 128-du-bao-quy-doi-buong-4-5-nai.sql — Dự báo SL đóng thùng: quy đổi buồng 4-5 nải (yêu cầu khách 07/12/2026)
--
-- Vấn đề: dòng 11 «Tổng KL thực tế» = BQ/buồng × dòng 10 (buồng nhập TT). Mẫu cân chỉ lấy buồng ≥ 6 nải,
-- buồng 4-5 nải nhẹ hơn → số thùng TT bị đẩy cao.
--
-- Cách làm:
--   10.1 so_buong_4_5_nai       = Σ max(0, số lượng − huỷ) các ô ĐGĐV cùng ngày + chi nhánh có đánh giá «4-5 nải»
--                                 (trigger ghi, không nhập tay — như tong_buong_nhap_thuc_te). Trừ huỷ để 10.1
--                                 nằm trong dòng 10 (dòng 10 đã trừ KSC).
--   10.2 tong_buong_quy_doi_thuc_te (GENERATED)
--                               = b10 − min(b45, b10) + min(b45, b10) × % quy đổi   (% kẹp [0, 1], mặc định 65%)
--                               = b10 − min(b45, b10) × (1 − %)
--   Dòng 11 / 13 / 15: tong_khoi_luong_thuc_te, tong_so_thung_thuc_te tính từ 10.2 thay vì dòng 10.
--   b45 = 0 → ra đúng số cũ. Công thức trùng app: features/quan-ly-nha-so-che/du-bao-sl-dong-thung/core/kpi.ts.
--   Postgres cấm cột GENERATED tham chiếu cột GENERATED khác → biểu thức 10.2 chép thẳng vào hai cột kia.
--
-- Đồng bộ:
--   - fn_dgdv_buong_4_5_nai_ngay(ngay, chi nhánh): nguồn 10.1, dùng chung cho trigger + RPC form.
--   - fn_du_bao_dong_bo (thân 102) + fn_dgdv_trg_du_bao_khoa_so (thân 102): ghi thêm so_buong_4_5_nai.
--   - Trigger ô ĐGĐV trg_dgdv_dong_bo_upd trên fp_farm_dgdv_dong (052 mục 6a) là AFTER UPDATE KHÔNG giới hạn cột
--     → sửa chữ đánh giá (danh_gia) cũng đồng bộ sang dự báo; không cần sửa trigger.
--
-- Phiếu cũ: cuối file tính lại MỌI (ngày, chi nhánh) có dự báo, kể cả phiếu khoá. Thứ tự cố ý: đổi biểu thức
-- GENERATED trước (lúc đó b45 = 0 → số không đổi, viết lại bảng không qua trigger), rồi fn_du_bao_dong_bo UPDATE
-- so_buong_4_5_nai → nhật ký 016 ghi đủ số cũ / mới của dòng 11, 13, 15 để tra / khôi phục.
--
-- Luồng phụ thuộc tong_so_thung_thuc_te (đã soát):
--   - KPI «Tỷ lệ thu hồi» Báo cáo sơ chế (118/120): mục tiêu CHỤP vào fp_farm_bao_cao_so_che_kpi qua
--     fn_bcsc_dong_bo_thu_hoi. Trigger trg_dbdt_dong_bo_thu_hoi (AFTER UPDATE dự báo) tự gọi khi phiếu dự báo đổi;
--     cuối file vẫn gọi lại cho mọi ngày có dự báo cho chắc (hàm chỉ ghi khi số khác, không đụng cột thưởng).
--   - KPI giám sát (rpc_kpi_gs_so_lieu_thang, 116/119): đọc tong_so_thung_thuc_te lúc chạy → tự đúng.
--   - Thưởng vượt tháng đã chốt (fp_farm_bcnc_chot_thang) giữ nguyên, không tính lại.
--
-- TRƯỚC KHI CHẠY (chỉ đọc trên DB thật): liệt kê biến thể danh_gia chứa «4» và «5» để chốt regex;
-- ước lượng số thùng TT trước / sau theo tháng × farm, báo Công rồi mới chạy.
--   SELECT danh_gia, count(*), sum(so_luong) FROM fp_farm_dgdv_dong
--    WHERE danh_gia ~ '4' AND danh_gia ~ '5' GROUP BY 1 ORDER BY 2 DESC;
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/128-du-bao-quy-doi-buong-4-5-nai.sql
-- =============================================================================
BEGIN;

-- 1) Cột nhập -----------------------------------------------------------------------------------
ALTER TABLE public.fp_farm_du_bao_sl_dong_thung
  ADD COLUMN IF NOT EXISTS so_buong_4_5_nai integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ty_le_quy_doi_4_5_nai numeric(18,6) NOT NULL DEFAULT 0.65;

COMMENT ON COLUMN public.fp_farm_du_bao_sl_dong_thung.so_buong_4_5_nai IS
  'Dòng 10.1: buồng 4-5 nải (TT) — Σ max(0, số lượng − huỷ) ô ĐGĐV cùng ngày + chi nhánh có đánh giá «4-5 nải». '
  'Trigger ghi, không nhập tay (migration 128)';
COMMENT ON COLUMN public.fp_farm_du_bao_sl_dong_thung.ty_le_quy_doi_4_5_nai IS
  'Tỷ lệ quy đổi buồng 4-5 nải sang buồng chuẩn (0–1, mặc định 0.65; tính kẹp [0, 1]) — migration 128';

-- 2) Cột GENERATED: 10.2 + dòng 11 / 13 tính theo 10.2 ---------------------------------------------
DO $$
DECLARE
  -- 10.2 = b10 − min(b45, b10) × (1 − %). b10 luôn ≥ 0 (trigger GREATEST(0, …)).
  c_qd constant text :=
    '(tong_buong_nhap_thuc_te::numeric'
    ' - (LEAST(GREATEST(so_buong_4_5_nai, 0), tong_buong_nhap_thuc_te))::numeric'
    ' * (1 - LEAST(GREATEST(ty_le_quy_doi_4_5_nai, 0), 1)))';
  c_kl text;
  c_thung text;
  v_phu_thuoc text;
BEGIN
  c_kl := format(
    'CASE WHEN so_buong_can_mau = 0 THEN 0::numeric '
    'ELSE (tong_can_nang_mau / so_buong_can_mau::numeric) * %s END', c_qd);
  c_thung := format(
    'CASE WHEN so_buong_can_mau = 0 OR quy_cach_dong_thung_thuc_te = 0::numeric THEN 0 '
    'ELSE (round((tong_can_nang_mau / so_buong_can_mau::numeric) * %s * ty_le_thu_hoi_thuc_te '
    '/ quy_cach_dong_thung_thuc_te))::integer END', c_qd);

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'fp_farm_du_bao_sl_dong_thung'
                    AND column_name = 'tong_buong_quy_doi_thuc_te') THEN
    EXECUTE format('ALTER TABLE public.fp_farm_du_bao_sl_dong_thung '
                   'ADD COLUMN tong_buong_quy_doi_thuc_te numeric(18,6) GENERATED ALWAYS AS (%s) STORED', c_qd);
  END IF;

  IF current_setting('server_version_num')::int >= 170000 THEN
    -- PG ≥ 17: đổi biểu thức tại chỗ (giữ thứ tự cột, viết lại bảng một lần).
    EXECUTE format('ALTER TABLE public.fp_farm_du_bao_sl_dong_thung '
                   'ALTER COLUMN tong_khoi_luong_thuc_te SET EXPRESSION AS (%s), '
                   'ALTER COLUMN tong_so_thung_thuc_te SET EXPRESSION AS (%s)', c_kl, c_thung);
  ELSE
    -- PG < 17: DROP + ADD lại. View / rule phụ thuộc cột sẽ chặn DROP (hoặc bị cuốn nếu CASCADE) → kiểm
    -- pg_depend trước, có thì dừng để soát tay. Hàm plpgsql (116/118/119/120) không ghi pg_depend, đọc theo
    -- tên lúc chạy nên không ảnh hưởng.
    SELECT string_agg(DISTINCT dep.classid::regclass::text || ':' || dep.objid::text, ', ')
      INTO v_phu_thuoc
      FROM pg_depend dep
      JOIN pg_attribute a ON a.attrelid = dep.refobjid AND a.attnum = dep.refobjsubid
     WHERE dep.refobjid = 'public.fp_farm_du_bao_sl_dong_thung'::regclass
       AND a.attname IN ('tong_khoi_luong_thuc_te', 'tong_so_thung_thuc_te')
       AND dep.classid <> 'pg_attrdef'::regclass   -- bỏ biểu thức GENERATED của chính cột
       AND dep.deptype = 'n';
    IF v_phu_thuoc IS NOT NULL THEN
      RAISE EXCEPTION 'Có đối tượng phụ thuộc cột GENERATED cần đổi (%): soát tay trước khi DROP', v_phu_thuoc;
    END IF;

    EXECUTE 'ALTER TABLE public.fp_farm_du_bao_sl_dong_thung '
            'DROP COLUMN tong_khoi_luong_thuc_te, DROP COLUMN tong_so_thung_thuc_te';
    EXECUTE format('ALTER TABLE public.fp_farm_du_bao_sl_dong_thung '
                   'ADD COLUMN tong_khoi_luong_thuc_te numeric(18,4) GENERATED ALWAYS AS (%s) STORED, '
                   'ADD COLUMN tong_so_thung_thuc_te integer GENERATED ALWAYS AS (%s) STORED', c_kl, c_thung);
  END IF;
END
$$;

COMMENT ON COLUMN public.fp_farm_du_bao_sl_dong_thung.tong_buong_quy_doi_thuc_te IS
  'Dòng 10.2: tổng buồng quy đổi chuẩn. GENERATED: b10 − min(b45, b10) + min(b45, b10) × tỷ lệ quy đổi (migration 128)';
COMMENT ON COLUMN public.fp_farm_du_bao_sl_dong_thung.tong_khoi_luong_thuc_te IS
  'Tổng KL thực tế (kg). GENERATED: canBQ * buồng quy đổi chuẩn (10.2) — migration 128';
COMMENT ON COLUMN public.fp_farm_du_bao_sl_dong_thung.tong_so_thung_thuc_te IS
  'Số thùng thực tế (đã ROUND). GENERATED: round(canBQ * buồng quy đổi chuẩn (10.2) * tyleTT / quyCachTT) — migration 128';

-- 3) Nguồn 10.1 ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS bigint
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT COALESCE(SUM(GREATEST(0, d.so_luong - d.so_luong_huy)), 0)::bigint
    FROM public.fp_farm_dgdv_dong d
    JOIN public.fp_farm_dgdv_lo l ON l.id = d.id_phieu_lo
    JOIN public.fp_farm_dgdv p ON p.id = l.id_phieu
   WHERE p.ngay = p_ngay
     AND p.id_chi_nhanh = p_id_chi_nhanh
     -- Biến thể thật (soát 07/12/2026): «4-5 nải», «4 - 5 nải», «Nấm xanh.4,5 nải» → nhận cả gạch nối lẫn phẩy.
     AND d.danh_gia ~* '4\s*[-–,]\s*5\s*n';
$$;
COMMENT ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) IS
  'Đánh giá đầu vào: Σ max(0, số lượng − huỷ) các ô đánh giá «4-5 nải» của ngày + chi nhánh — dòng 10.1 Dự báo '
  'SL đóng thùng (migration 128)';

REVOKE ALL ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_dgdv_buong_4_5_nai_ngay(date, bigint) TO authenticated;

-- 4) Trigger khoá số khi lưu dự báo (thân 102 + so_buong_4_5_nai) ----------------------------------
CREATE OR REPLACE FUNCTION public.fn_dgdv_trg_du_bao_khoa_so()
    RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_thu bigint;
  v_ksc bigint;
  v_dau integer;
  v_cuoi integer;
  v_buong bigint;
  v_kg numeric;
  v_ap boolean;
BEGIN
  SELECT t.tong_thu, t.ksc INTO v_thu, v_ksc FROM public.fn_du_bao_thu_ksc_ngay(NEW.ngay, NEW.id_chi_nhanh) t;
  SELECT t.ton_dau, t.ton_cuoi INTO v_dau, v_cuoi FROM public.fn_du_bao_ton_ngay(NEW.ngay, NEW.id_chi_nhanh) t;
  NEW.sl_buong_ton_dau_ngay := COALESCE(v_dau, 0);
  NEW.sl_buong_ton_cuoi_ngay := COALESCE(v_cuoi, 0);
  NEW.so_buong_ksc := COALESCE(v_ksc, 0)::integer;
  NEW.tong_buong_nhap_thuc_te :=
    GREATEST(0, COALESCE(v_dau, 0) + COALESCE(v_thu, 0) - COALESCE(v_ksc, 0) - COALESCE(v_cuoi, 0))::integer;
  NEW.so_buong_4_5_nai := COALESCE(public.fn_dgdv_buong_4_5_nai_ngay(NEW.ngay, NEW.id_chi_nhanh), 0)::integer;

  SELECT t.so_buong, t.tong_kg, t.ap_dung INTO v_buong, v_kg, v_ap
    FROM public.fn_dgdv_can_mau_ngay(NEW.ngay, NEW.id_chi_nhanh) t;
  IF COALESCE(v_ap, false) THEN
    NEW.so_buong_can_mau := COALESCE(v_buong, 0)::integer;
    NEW.tong_can_nang_mau := COALESCE(v_kg, 0);
  END IF;
  RETURN NEW;
END;
$$;

-- 5) Đồng bộ dự báo (thân 102 + so_buong_4_5_nai) -------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_du_bao_dong_bo(p_ngay date, p_id_chi_nhanh bigint)
    RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_thu bigint;
  v_ksc integer;
  v_dau integer;
  v_cuoi integer;
  v_nhap integer;
  v_b45 integer;
  v_buong bigint;
  v_kg numeric;
  v_ap boolean;
BEGIN
  IF p_ngay IS NULL OR p_id_chi_nhanh IS NULL THEN
    RETURN;
  END IF;

  SELECT t.tong_thu, COALESCE(t.ksc, 0)::integer INTO v_thu, v_ksc
    FROM public.fn_du_bao_thu_ksc_ngay(p_ngay, p_id_chi_nhanh) t;
  SELECT t.ton_dau, t.ton_cuoi INTO v_dau, v_cuoi FROM public.fn_du_bao_ton_ngay(p_ngay, p_id_chi_nhanh) t;
  SELECT t.so_buong, t.tong_kg, t.ap_dung INTO v_buong, v_kg, v_ap
    FROM public.fn_dgdv_can_mau_ngay(p_ngay, p_id_chi_nhanh) t;
  v_ksc := COALESCE(v_ksc, 0);
  v_nhap := GREATEST(0, COALESCE(v_dau, 0) + COALESCE(v_thu, 0) - v_ksc - COALESCE(v_cuoi, 0))::integer;
  v_b45 := COALESCE(public.fn_dgdv_buong_4_5_nai_ngay(p_ngay, p_id_chi_nhanh), 0)::integer;
  v_ap := COALESCE(v_ap, false);

  -- Ngày trước mốc: KHÔNG ghi 0 đè số dòng 1–2 nhập tay (giữ giá trị hiện có của dòng).
  UPDATE public.fp_farm_du_bao_sl_dong_thung
     SET tong_buong_nhap_thuc_te = v_nhap,
         sl_buong_ton_dau_ngay = COALESCE(v_dau, 0),
         sl_buong_ton_cuoi_ngay = COALESCE(v_cuoi, 0),
         so_buong_ksc = v_ksc,
         so_buong_4_5_nai = v_b45,
         so_buong_can_mau = CASE WHEN v_ap THEN COALESCE(v_buong, 0)::integer ELSE so_buong_can_mau END,
         tong_can_nang_mau = CASE WHEN v_ap THEN COALESCE(v_kg, 0) ELSE tong_can_nang_mau END
   WHERE ngay = p_ngay
     AND id_chi_nhanh = p_id_chi_nhanh
     AND ((tong_buong_nhap_thuc_te, sl_buong_ton_dau_ngay, sl_buong_ton_cuoi_ngay, so_buong_ksc, so_buong_4_5_nai)
          IS DISTINCT FROM (v_nhap, COALESCE(v_dau, 0), COALESCE(v_cuoi, 0), v_ksc, v_b45)
          OR (v_ap AND (so_buong_can_mau, tong_can_nang_mau) IS DISTINCT FROM (COALESCE(v_buong, 0)::integer, COALESCE(v_kg, 0))));
END;
$$;

REVOKE ALL ON FUNCTION public.fn_du_bao_dong_bo(date, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_dgdv_trg_du_bao_khoa_so() FROM PUBLIC, anon, authenticated;

-- 6) Tính lại MỌI phiếu cũ (kể cả khoá) ------------------------------------------------------------
SELECT public.fn_du_bao_dong_bo(x.ngay, x.id_chi_nhanh)
  FROM (SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_du_bao_sl_dong_thung) x;

-- KPI «Tỷ lệ thu hồi» Báo cáo sơ chế chụp mục tiêu = tong_so_thung_thuc_te → đồng bộ lại (chỉ ghi khi khác).
SELECT public.fn_bcsc_dong_bo_thu_hoi(x.ngay, x.id_chi_nhanh)
  FROM (SELECT DISTINCT ngay, id_chi_nhanh FROM public.fp_farm_du_bao_sl_dong_thung) x;

COMMIT;

NOTIFY pgrst, 'reload schema';

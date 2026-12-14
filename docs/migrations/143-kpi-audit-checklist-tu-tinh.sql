-- =============================================================================
-- 143-kpi-audit-checklist-tu-tinh.sql — KPI nhân viên Audit: DB tự tính điểm từ checklist
--                                       + nạp 20 tiêu chí đánh giá farm mẫu
--
-- 1) Trigger trg_kpi_audit_a_tinh_checklist (BEFORE INSERT/UPDATE, tên bắt đầu «a» để chạy TRƯỚC
--    trg_kpi_audit_kiem_luot): lượt có checklist (mảng khác rỗng) thì diem_audit, du_20_muc, so_loi,
--    so_loi_co_bang_chung do DB tính lại từ checklist — client gửi số khác cũng bị ghi đè.
--    Lượt checklist rỗng (lượt cũ / chưa có danh mục) giữ số nhập tay.
--    Công thức khớp features/quan-ly-nha-so-che/kpi-audit/core/checklist.ts (tongHopChecklist):
--      điểm = Đạt / (Đạt + Không đạt) × 100, làm tròn 2 số; toàn N/A = 100
--      số lỗi = số Không đạt; có bằng chứng = Không đạt có ≥ 1 ảnh
--      đủ hạng mục = chấm hết VÀ mọi Không đạt có ảnh
--    so_loi_dong_dung_han / so_loi_lap_lai vẫn nhập tay nhưng bị kẹp ≤ so_loi (CHECK của 137).
--
-- 2) 20 tiêu chí mẫu — chỉ nạp khi danh mục còn trống; quản lý sửa / thêm / tắt ở tab Cài đặt.
--
-- Idempotent:
--   bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/143-kpi-audit-checklist-tu-tinh.sql
-- =============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_kpi_audit_tinh_checklist() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_tong int;
  v_dat int;
  v_khong_dat int;
  v_na int;
  v_co_anh int;
BEGIN
  IF NEW.checklist IS NULL OR jsonb_typeof(NEW.checklist) <> 'array' OR jsonb_array_length(NEW.checklist) = 0 THEN
    RETURN NEW;
  END IF;

  SELECT count(*),
         count(*) FILTER (WHERE e->>'ket_qua' = 'dat'),
         count(*) FILTER (WHERE e->>'ket_qua' = 'khong_dat'),
         count(*) FILTER (WHERE e->>'ket_qua' = 'na'),
         count(*) FILTER (WHERE e->>'ket_qua' = 'khong_dat'
                            AND jsonb_typeof(e->'anh') = 'array' AND jsonb_array_length(e->'anh') > 0)
    INTO v_tong, v_dat, v_khong_dat, v_na, v_co_anh
    FROM jsonb_array_elements(NEW.checklist) AS e;

  NEW.diem_audit := CASE
    WHEN v_dat + v_khong_dat > 0 THEN round(v_dat::numeric * 100 / (v_dat + v_khong_dat), 2)
    WHEN v_na = v_tong THEN 100
    ELSE 0
  END;
  NEW.so_loi := v_khong_dat;
  NEW.so_loi_co_bang_chung := v_co_anh;
  NEW.du_20_muc := (v_dat + v_khong_dat + v_na = v_tong) AND v_co_anh = v_khong_dat;
  NEW.so_loi_dong_dung_han := LEAST(NEW.so_loi_dong_dung_han, v_khong_dat);
  NEW.so_loi_lap_lai := LEAST(NEW.so_loi_lap_lai, v_khong_dat);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_kpi_audit_tinh_checklist() FROM PUBLIC, anon;

CREATE OR REPLACE TRIGGER trg_kpi_audit_a_tinh_checklist BEFORE INSERT OR UPDATE ON public.fp_farm_kpi_audit_luot
  FOR EACH ROW EXECUTE FUNCTION public.fn_kpi_audit_tinh_checklist();

-- 2) 20 tiêu chí mẫu ---------------------------------------------------------------
INSERT INTO public.fp_var_kpi_audit_tieu_chi (thu_tu, nhom, ten, cach_kiem, trong_yeu)
SELECT v.thu_tu, v.nhom, v.ten, v.cach_kiem, v.trong_yeu
  FROM (VALUES
    (1,  'I. Vệ sinh & an toàn thực phẩm', 'Nhà xưởng, sàn, mương thoát nước sạch; không đọng nước, không rác',
         'Quan sát toàn khu sơ chế', false),
    (2,  'I. Vệ sinh & an toàn thực phẩm', 'Bể rửa, bể phèn thay nước đúng tần suất, nước trong',
         'Quan sát + đối chiếu nhật ký pha phèn', false),
    (3,  'I. Vệ sinh & an toàn thực phẩm', 'Công nhân mặc bảo hộ, đội mũ, đeo găng; không đeo trang sức',
         'Quan sát ngẫu nhiên 10 công nhân', false),
    (4,  'I. Vệ sinh & an toàn thực phẩm', 'Không có động vật gây hại (chuột, chim, côn trùng) trong khu sơ chế',
         'Tìm dấu vết, kiểm bẫy', true),
    (5,  'I. Vệ sinh & an toàn thực phẩm', 'Dụng cụ, dao, khay, băng chuyền vệ sinh sạch theo checklist ngày',
         'Quan sát + đối chiếu checklist bàn giao', false),
    (6,  'II. Chất lượng sản phẩm', 'Không còn rệp sáp sống trên nải / quả',
         'Mở ngẫu nhiên 10 thùng', true),
    (7,  'II. Chất lượng sản phẩm', 'Quả dập, xước, thối cuống trong mức cho phép',
         'Mở ngẫu nhiên 10 thùng', false),
    (8,  'II. Chất lượng sản phẩm', 'Phân loại, phẩm cấp đúng tiêu chuẩn khách hàng',
         'Đối chiếu tiêu chuẩn phẩm cấp', false),
    (9,  'II. Chất lượng sản phẩm', 'Trọng lượng thùng đúng quy định',
         'Cân ngẫu nhiên 5 thùng', false),
    (10, 'II. Chất lượng sản phẩm', 'Phun / xử lý cùi đúng nồng độ, đúng quy trình',
         'Quan sát + đối chiếu nhật ký pha thuốc phun cùi', true),
    (11, 'III. Đóng gói & truy xuất', 'Thùng, túi, nhãn đúng quy cách, in đủ thông tin',
         'Kiểm ngẫu nhiên 10 thùng', false),
    (12, 'III. Đóng gói & truy xuất', 'Mã lô / truy xuất ghi đầy đủ, khớp phiếu nhập kho thành phẩm',
         'Đối chiếu nhãn thùng với phiếu nhập kho', true),
    (13, 'III. Đóng gói & truy xuất', 'Xếp pallet, đai nẹp đúng quy cách; thùng không móp méo',
         'Quan sát khu chờ xuất', false),
    (14, 'IV. Kho & bảo quản', 'Nhiệt độ kho lạnh đúng chuẩn, có ghi nhật ký nhiệt độ',
         'Đọc nhiệt kế + đối chiếu nhật ký', true),
    (15, 'IV. Kho & bảo quản', 'Hàng xếp theo FIFO, cách tường / sàn đúng quy định',
         'Quan sát trong kho', false),
    (16, 'IV. Kho & bảo quản', 'Tồn kho thực tế khớp sổ sách',
         'Đếm ngẫu nhiên 3 mã hàng', true),
    (17, 'IV. Kho & bảo quản', 'Hoá chất, phân thuốc để khu riêng, có nhãn, có sổ xuất nhập',
         'Quan sát + đối chiếu sổ kho phân thuốc', false),
    (18, 'V. Hồ sơ & thiết bị', 'Nhật ký sơ chế, checklist bàn giao ca ghi đầy đủ, đúng hạn',
         'Kiểm hồ sơ 7 ngày gần nhất', false),
    (19, 'V. Hồ sơ & thiết bị', 'Lỗi CAPA kỳ audit trước đã khắc phục, có bằng chứng',
         'Đối chiếu biên bản audit kỳ trước', true),
    (20, 'V. Hồ sơ & thiết bị', 'Thiết bị (băng chuyền, cân, máy lạnh) bảo dưỡng đúng kế hoạch; cân còn hạn kiểm định',
         'Đối chiếu sổ bảo dưỡng + tem kiểm định', false)
  ) AS v(thu_tu, nhom, ten, cach_kiem, trong_yeu)
 WHERE NOT EXISTS (SELECT 1 FROM public.fp_var_kpi_audit_tieu_chi);

COMMIT;

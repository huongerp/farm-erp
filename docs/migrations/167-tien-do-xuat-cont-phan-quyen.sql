-- =============================================================================
-- 167-tien-do-xuat-cont-phan-quyen.sql — seed quyền Tiến độ xuất cont theo vai trò
--
-- 165 chép quyền từ Tồn kho Sơ chế nên một số chức vụ có create nhưng thiếu update
-- (không sửa được kế hoạch đã tạo), hoặc chưa có quyền xem module (Kỹ thuật, Sản xuất,
-- TC-HC FARM). Bổ sung quyền xem các module liên quan để mở được dữ liệu chứng từ,
-- phản ánh, dự báo và đăng ký xe trong luồng theo dõi xuất cont.
--
-- Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/167-tien-do-xuat-cont-phan-quyen.sql
-- =============================================================================
BEGIN;

-- 1) Quyền module chính theo vai trò
INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
SELECT cv.id, 'quan-ly-nha-so-che/tien-do-xuat-cont', s.actions
  FROM (VALUES
    (6,  ARRAY['view','create','update']::text[]),          -- QL-NSC: quản lý kế hoạch farm
    (8,  ARRAY['view','create','update']::text[]),          -- Quản lý bộ phận Kho Vận
    (11, ARRAY['view']::text[]),                            -- Nhân viên Mua hàng: chỉ xem
    (12, ARRAY['view','create','update']::text[]),          -- Nhân viên Kho vận: đối chiếu, gắn phiếu
    (13, ARRAY['view']::text[]),                            -- Nhân viên hành chính: chỉ xem
    (14, ARRAY['view']::text[]),                            -- Quản lý bộ phận Nhân Sự: chỉ xem
    (15, ARRAY['view']::text[]),                            -- Nhóm trưởng sản xuất: chỉ xem
    (16, ARRAY['view']::text[]),                            -- Nhân viên Kinh doanh: chỉ xem
    (19, ARRAY['view']::text[]),                            -- QA-NSC: chỉ xem
    (20, ARRAY['view']::text[]),                            -- Giám sát điều hành: chỉ xem
    (21, ARRAY['view']::text[]),                            -- Kỹ thuật: chỉ xem
    (22, ARRAY['view']::text[]),                            -- Nhân viên Sản xuất: chỉ xem
    (23, ARRAY['view','create','update']::text[])            -- TC-HC FARM: lập, sửa kế hoạch
  ) AS s(id, actions)
  JOIN public.fp_var_chuc_vu cv ON cv.id = s.id
ON CONFLICT (chuc_vu_id, module_id) DO UPDATE SET actions = EXCLUDED.actions;

-- 2) Quyền xem module liên quan cho các vai trò vừa bổ sung (chỉ thêm 'view' nếu đang thiếu)
WITH seed(cv_id, module_id) AS (VALUES
  (8, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (8, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (11, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (11, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (12, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (12, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (21, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (21, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (21, 'quan-ly-nha-so-che/phieu-kho-phan-thuoc'),
  (21, 'quan-ly-nha-so-che/ton-kho-phan-thuoc'),
  (21, 'quan-ly-nha-so-che/dang-ky-nhan-hang'),
  (22, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (22, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (22, 'quan-ly-nha-so-che/phieu-kho-phan-thuoc'),
  (22, 'quan-ly-nha-so-che/ton-kho-phan-thuoc'),
  (22, 'quan-ly-nha-so-che/dang-ky-nhan-hang'),
  (23, 'quan-ly-nha-so-che/du-bao-sl-dong-thung'),
  (23, 'quan-ly-nha-so-che/phan-anh-khach-hang'),
  (23, 'quan-ly-nha-so-che/phieu-kho-phan-thuoc'),
  (23, 'quan-ly-nha-so-che/ton-kho-phan-thuoc')
)
INSERT INTO public.fp_var_phan_quyen (chuc_vu_id, module_id, actions)
SELECT s.cv_id, s.module_id, ARRAY['view']::text[]
  FROM seed s
  JOIN public.fp_var_chuc_vu cv ON cv.id = s.cv_id
ON CONFLICT (chuc_vu_id, module_id) DO UPDATE SET actions =
  CASE WHEN 'view' = ANY(public.fp_var_phan_quyen.actions) THEN public.fp_var_phan_quyen.actions
       ELSE array_append(public.fp_var_phan_quyen.actions, 'view') END;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- 111 — Phiếu kho NSC (fp_farm_phieu_kho_phan_thuoc) + Phân thuốc (fp_pt_phieu_kho): mở sửa ngày phiếu
-- cho mọi người có quyền sửa phiếu. Trước đây trigger chỉ cho cấp bậc 1 / quản trị đổi `ngay` (migration 035).
-- Giữ nguyên: khoá phiếu đã duyệt, cột xin sửa chỉ đổi qua RPC, duyệt lại thu quyền sửa.

CREATE OR REPLACE FUNCTION public.fn_kho_pt_khoa_phieu()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_module    text := TG_ARGV[0];
  -- Cột không tính là "nội dung phiếu" khi so ca chỉ đổi quyết định duyệt.
  v_cot_duyet text[] := ARRAY['trang_thai', 'trao_doi', 'id_nguoi_duyet', 'tg_cap_nhat'];
  v_cot_sua   text[] := ARRAY['trang_thai_sua', 'id_nguoi_xin_sua', 'ten_nguoi_xin_sua', 'ly_do_xin_sua',
                              'tg_xin_sua', 'id_nguoi_cap_sua', 'ten_nguoi_cap_sua', 'tg_cap_sua'];
  v_duyet_lai boolean := false;
  v_duoc_cap  boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_duyet_lai := NEW.trang_thai = 'Đã duyệt' AND OLD.trang_thai IS DISTINCT FROM 'Đã duyệt';
  END IF;

  IF current_user = 'authenticated' AND NOT public.fn_co_quyen_module(v_module, ARRAY['admin', 'all']) THEN
    IF TG_OP = 'UPDATE' THEN
      -- Cột xin sửa chỉ đổi qua RPC (SECURITY DEFINER), không PATCH thẳng.
      IF EXISTS (
           SELECT 1 FROM unnest(v_cot_sua) c
            WHERE to_jsonb(NEW) -> c IS DISTINCT FROM to_jsonb(OLD) -> c
         ) THEN
        RAISE EXCEPTION 'Trạng thái xin sửa chỉ đổi qua nút Xin sửa / Cấp quyền sửa.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

    IF OLD.trang_thai = 'Đã duyệt' THEN
      v_duoc_cap := COALESCE(OLD.trang_thai_sua = 'da_cap'
                             AND OLD.id_nguoi_xin_sua = public.nhan_vien_hien_tai_id(), false);

      IF v_duoc_cap THEN
        -- Bản sửa của người được cấp phải được duyệt lại.
        IF TG_OP = 'UPDATE' THEN
          NEW.trang_thai := 'Chờ duyệt';
        END IF;
      ELSIF TG_OP = 'UPDATE'
            AND (to_jsonb(NEW) - v_cot_duyet) = (to_jsonb(OLD) - v_cot_duyet)
            AND public.fn_co_quyen_module(v_module, ARRAY['approve']) THEN
        NULL;  -- Người duyệt đổi quyết định duyệt — luồng sẵn có.
      ELSE
        RAISE EXCEPTION 'Phiếu % đã duyệt — chỉ cấp bậc 1 hoặc quản trị mới sửa, xoá được. Bấm "Xin sửa" để xin cấp quyền.', OLD.so_phieu
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  -- Duyệt lại = thu quyền sửa đã cấp (chạy cho mọi người gọi).
  IF v_duyet_lai THEN
    NEW.trang_thai_sua    := NULL;
    NEW.id_nguoi_xin_sua  := NULL;
    NEW.ten_nguoi_xin_sua := NULL;
    NEW.ly_do_xin_sua     := NULL;
    NEW.tg_xin_sua        := NULL;
    NEW.id_nguoi_cap_sua  := NULL;
    NEW.ten_nguoi_cap_sua := NULL;
    NEW.tg_cap_sua        := NULL;
  END IF;

  RETURN COALESCE(NEW, OLD);
END
$function$;

NOTIFY pgrst, 'reload schema';

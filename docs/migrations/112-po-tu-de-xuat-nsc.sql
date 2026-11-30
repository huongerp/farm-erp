-- 112 — Đơn đặt hàng (PO) lập từ Đề xuất mua hàng của Nhà sơ chế (fp_farm_de_xuat_mua_hang).
-- Luồng như Phiếu đề xuất vật tư (Kho vận): chọn dòng + SL đặt từng phần → PO gắn ngược đề xuất.
-- Hàng NSC (fp_farm_danh_sach_hang_hoa) khác danh mục PO (fp_mh_danh_sach_hang_hoa) → dòng PO lưu thêm
-- id hàng NSC gốc (id_hang_hoa_nguon) để đếm "đã đặt" theo dòng đề xuất. Hàng giao vẫn nhập kho NSC
-- bằng phiếu kho NSC (không dùng "Tạo phiếu nhập từ đơn").

ALTER TABLE public.fp_mh_don_dat_hang
  ADD COLUMN IF NOT EXISTS id_farm_de_xuat_mua_hang bigint
    REFERENCES public.fp_farm_de_xuat_mua_hang(id) ON DELETE SET NULL;

ALTER TABLE public.fp_mh_don_dat_hang
  DROP CONSTRAINT IF EXISTS fp_mh_ddh_mot_nguon_de_xuat_check;
ALTER TABLE public.fp_mh_don_dat_hang
  ADD CONSTRAINT fp_mh_ddh_mot_nguon_de_xuat_check
    CHECK (id_phieu_de_xuat_vat_tu IS NULL OR id_farm_de_xuat_mua_hang IS NULL);

CREATE INDEX IF NOT EXISTS idx_fp_mh_don_dat_hang_id_farm_de_xuat
  ON public.fp_mh_don_dat_hang USING btree (id_farm_de_xuat_mua_hang);

COMMENT ON COLUMN public.fp_mh_don_dat_hang.id_farm_de_xuat_mua_hang IS
  'Đề xuất mua hàng NSC nguồn của PO (loại trừ với id_phieu_de_xuat_vat_tu).';

ALTER TABLE public.fp_mh_don_dat_hang_chi_tiet
  ADD COLUMN IF NOT EXISTS id_hang_hoa_nguon bigint
    REFERENCES public.fp_farm_danh_sach_hang_hoa(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.fp_mh_don_dat_hang_chi_tiet.id_hang_hoa_nguon IS
  'Hàng NSC (fp_farm_danh_sach_hang_hoa) của dòng đề xuất đã sinh ra dòng PO này — đếm SL đã đặt theo đề xuất NSC.';

-- View danh sách: số phiếu đề xuất lấy từ cả hai nguồn; cột mới nối cuối view.
CREATE OR REPLACE VIEW public.v_don_dat_hang_summary WITH (security_invoker='true') AS
 SELECT d.id,
    d.so_po,
    d.ngay_dat,
    d.ngay_giao_dk,
    d.id_nha_cung_cap,
    d.ten_nha_cung_cap,
    d.id_kho_nhan,
    d.ten_kho_nhan,
    d.id_phieu_de_xuat_vat_tu,
    d.id_nguoi_dat,
    d.id_nguoi_duyet,
    d.ghi_chu,
    d.trang_thai,
    d.tg_tao,
    d.tg_cap_nhat,
    COALESCE(pdx.so_phieu, fdx.so_phieu) AS so_phieu_de_xuat_ref,
    ncc.ma_doi_tac AS ref_ma_nha_cung_cap,
    COALESCE(d.ten_nha_cung_cap, ncc.ten_doi_tac) AS ref_ten_nha_cung_cap,
    COALESCE(d.ten_kho_nhan, kho_ref.ten_kho) AS ref_ten_kho_nhan,
    nv_dat.ho_va_ten AS ref_ten_nguoi_dat,
    'NV'::text || nv_dat.id::text AS ref_ma_nguoi_dat,
    nv_duyet.ho_va_ten AS ref_ten_nguoi_duyet,
        CASE
            WHEN d.id_nguoi_duyet IS NOT NULL THEN 'NV'::text || d.id_nguoi_duyet::text
            ELSE NULL::text
        END AS ref_ma_nguoi_duyet,
    ct.so_dong_hang,
    ct.tong_tien,
    d.dieu_khoan_thanh_toan,
    d.vat_phan_tram,
    vat.tien_vat,
    ct.tong_tien + vat.tien_vat AS tong_tien_sau_vat,
    d.id_farm_de_xuat_mua_hang
   FROM fp_mh_don_dat_hang d
     LEFT JOIN fp_mh_phieu_de_xuat_vat_tu pdx ON pdx.id = d.id_phieu_de_xuat_vat_tu
     LEFT JOIN fp_farm_de_xuat_mua_hang fdx ON fdx.id = d.id_farm_de_xuat_mua_hang
     LEFT JOIN fp_mh_danh_sach_doi_tac ncc ON ncc.id = d.id_nha_cung_cap AND ncc.loai_doi_tac = 'nha_cung_cap'::text
     LEFT JOIN fp_mh_danh_sach_kho kho_ref ON kho_ref.id = d.id_kho_nhan
     LEFT JOIN fp_var_nhan_vien nv_dat ON nv_dat.id = d.id_nguoi_dat
     LEFT JOIN fp_var_nhan_vien nv_duyet ON nv_duyet.id = d.id_nguoi_duyet
     LEFT JOIN LATERAL ( SELECT count(*)::integer AS so_dong_hang,
            COALESCE(sum(c.thanh_tien), 0::numeric) AS tong_tien
           FROM fp_mh_don_dat_hang_chi_tiet c
          WHERE c.id_don_dat_hang = d.id) ct ON true
     CROSS JOIN LATERAL ( SELECT round(ct.tong_tien * COALESCE(d.vat_phan_tram, 0::numeric) / 100::numeric, 0) AS tien_vat) vat;

NOTIFY pgrst, 'reload schema';

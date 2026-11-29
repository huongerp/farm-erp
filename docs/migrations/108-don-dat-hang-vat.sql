-- 108: Đơn đặt hàng — VAT % cho cả đơn.
-- Kế toán cần tiền VAT của từng PO để làm file kế toán (mỗi PO một dòng «VAT x% PDX-…»).
-- Một mức VAT cho cả đơn: NULL = không VAT. thanh_tien từng dòng giữ nguyên (trước thuế) nên giá nhập kho,
-- NXT giá trị, thống kê PO không đổi.
--   * fp_mh_don_dat_hang.vat_phan_tram numeric(5,2) NULL, 0–100.
--   * v_don_dat_hang_summary: thêm vat_phan_tram, tien_vat, tong_tien_sau_vat ở CUỐI (giữ cột + thứ tự của 048).
--     tien_vat = round(tong_tien * vat / 100) — làm tròn đồng, khớp core/vat.ts.
--   * v_don_dat_hang_chi_tiet_flat: chép bản của 106-danh-muc-ke-toan, thêm 3 cột trên ở CUỐI
--     (file xuất Chi tiết sinh dòng VAT theo đơn). Chạy SAU 106-danh-muc-ke-toan.
--   * v_xuat_don_dat_hang (đồng bộ Google Sheet = key xuất danh sách): thêm tong_tien + 3 cột ở CUỐI.
-- security_invoker giữ nguyên → RLS bảng nền vẫn áp. GRANT giữ nguyên (OR REPLACE). Trigger nhật ký đã có.

BEGIN;

ALTER TABLE public.fp_mh_don_dat_hang ADD COLUMN IF NOT EXISTS vat_phan_tram numeric(5,2);

ALTER TABLE public.fp_mh_don_dat_hang DROP CONSTRAINT IF EXISTS fp_mh_don_dat_hang_vat_phan_tram_check;
ALTER TABLE public.fp_mh_don_dat_hang
  ADD CONSTRAINT fp_mh_don_dat_hang_vat_phan_tram_check CHECK (vat_phan_tram >= 0 AND vat_phan_tram <= 100);

COMMENT ON COLUMN public.fp_mh_don_dat_hang.vat_phan_tram IS 'VAT % áp cho cả đơn (NULL = không VAT)';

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
    pdx.so_phieu AS so_phieu_de_xuat_ref,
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
    ct.tong_tien + vat.tien_vat AS tong_tien_sau_vat
   FROM fp_mh_don_dat_hang d
     LEFT JOIN fp_mh_phieu_de_xuat_vat_tu pdx ON pdx.id = d.id_phieu_de_xuat_vat_tu
     LEFT JOIN fp_mh_danh_sach_doi_tac ncc ON ncc.id = d.id_nha_cung_cap AND ncc.loai_doi_tac = 'nha_cung_cap'::text
     LEFT JOIN fp_mh_danh_sach_kho kho_ref ON kho_ref.id = d.id_kho_nhan
     LEFT JOIN fp_var_nhan_vien nv_dat ON nv_dat.id = d.id_nguoi_dat
     LEFT JOIN fp_var_nhan_vien nv_duyet ON nv_duyet.id = d.id_nguoi_duyet
     LEFT JOIN LATERAL (
       SELECT count(*)::integer AS so_dong_hang,
              COALESCE(sum(c.thanh_tien), 0)::numeric AS tong_tien
         FROM fp_mh_don_dat_hang_chi_tiet c
        WHERE c.id_don_dat_hang = d.id
     ) ct ON true
     CROSS JOIN LATERAL (
       SELECT round(ct.tong_tien * COALESCE(d.vat_phan_tram, 0) / 100, 0)::numeric AS tien_vat
     ) vat;

CREATE OR REPLACE VIEW public.v_don_dat_hang_chi_tiet_flat WITH (security_invoker='true') AS
 SELECT ct.id AS chi_tiet_id,
    ct.id_don_dat_hang,
    ct.id_hang_hoa,
    ct.so_luong,
    ct.don_vi_tinh,
    ct.don_gia,
    ct.thanh_tien,
    ct.ghi_chu AS chi_tiet_ghi_chu,
    hh.ma_hang_hoa AS ma_hang,
    hh.ten_hang_hoa AS ten_hang,
    s.id,
    s.so_po,
    s.ngay_dat,
    s.ngay_giao_dk,
    s.id_nha_cung_cap,
    s.ten_nha_cung_cap,
    s.id_kho_nhan,
    s.ten_kho_nhan,
    s.id_phieu_de_xuat_vat_tu,
    s.id_nguoi_dat,
    s.id_nguoi_duyet,
    s.ghi_chu,
    s.trang_thai,
    s.tg_tao,
    s.tg_cap_nhat,
    s.so_phieu_de_xuat_ref,
    s.ref_ma_nha_cung_cap,
    s.ref_ten_nha_cung_cap,
    s.ref_ten_kho_nhan,
    s.ref_ten_nguoi_dat,
    s.ref_ma_nguoi_dat,
    s.ref_ten_nguoi_duyet,
    s.ref_ma_nguoi_duyet,
    ct.phan_loai,
    ct.muc_dich_su_dung,
    ct.id_danh_muc_ke_toan,
    dmkt.ten AS ten_danh_muc_ke_toan,
    s.vat_phan_tram,
    s.tien_vat,
    s.tong_tien_sau_vat
   FROM (((public.fp_mh_don_dat_hang_chi_tiet ct
     JOIN public.v_don_dat_hang_summary s ON ((s.id = ct.id_don_dat_hang)))
     LEFT JOIN public.fp_mh_danh_sach_hang_hoa hh ON ((hh.id = ct.id_hang_hoa)))
     LEFT JOIN public.fp_var_danh_muc_ke_toan dmkt ON ((dmkt.id = ct.id_danh_muc_ke_toan)));

CREATE OR REPLACE VIEW public.v_xuat_don_dat_hang WITH (security_invoker='true') AS
SELECT s.id,
       s.so_po,
       s.ngay_dat,
       s.ngay_giao_dk,
       s.trang_thai,
       s.ref_ten_nha_cung_cap AS ten_nha_cung_cap,
       s.ref_ma_nha_cung_cap AS ma_nha_cung_cap,
       s.id_nha_cung_cap,
       s.ref_ten_kho_nhan AS ten_kho_nhan,
       s.id_kho_nhan,
       s.so_phieu_de_xuat_ref AS so_phieu_de_xuat,
       s.id_phieu_de_xuat_vat_tu,
       s.ref_ten_nguoi_dat AS ten_nguoi_dat,
       s.ref_ma_nguoi_dat AS ma_nguoi_dat,
       s.id_nguoi_dat,
       s.ref_ten_nguoi_duyet AS ten_nguoi_duyet,
       s.ref_ma_nguoi_duyet AS ma_nguoi_duyet,
       s.id_nguoi_duyet,
       s.dieu_khoan_thanh_toan,
       s.ghi_chu,
       s.tg_cap_nhat,
       s.tg_tao,
       s.tong_tien,
       s.vat_phan_tram,
       s.tien_vat,
       s.tong_tien_sau_vat
  FROM public.v_don_dat_hang_summary s;

COMMIT;

NOTIFY pgrst, 'reload schema';

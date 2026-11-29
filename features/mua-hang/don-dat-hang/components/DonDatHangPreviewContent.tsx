/**
 * Nội dung in đơn đặt hàng (PO) — khung chuẩn hệ thống (PhieuInParts): thông tin đơn, bảng hàng hoá
 * (chữ dài xuống dòng, không cắt "…"; DM kế toán | Danh mục | Nhóm chi tiết | Phân loại luôn in theo thứ tự file kế toán —
 * cần gọn thì ẩn cột trong cài đặt in; Mục đích trống tự ẩn, Ghi chú luôn in), tổng cộng (+ dòng VAT và tổng sau VAT khi đơn có VAT) + số tiền bằng chữ, ô ký.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { soTienBangChu } from '../../../../lib/so-tien-bang-chu';
import { cotCoDuLieu } from '../../../../lib/phieu-in/tong-so-luong';
import {
  BangThongTin,
  HangKyTen,
  KhungPhieu,
  TD_IN,
  TH_IN,
} from '../../../../components/shared/phieu-in/PhieuInParts';
import type { DonDatHang } from '../core/types';
import { TRANG_THAI_KEY } from '../core/constants';
import { coVat, nhanPhanTramVat, tinhVatDon } from '../core/vat';

const th = `${TH_IN} p-1.5 text-[9pt]`;
const td = `${TD_IN} p-1.5`;
const ngayIn = (v?: string | null) => formatYmdToDisplay(v?.slice(0, 10));
const tien = (v: number | null | undefined) => (v != null ? formatNumberVN(v, { maxFractionDigits: 0 }) : '');

interface Props {
  po: DonDatHang;
}

const DonDatHangPreviewContent: React.FC<Props> = ({ po }) => {
  const { t } = useTranslation();
  const chiTiet = po.chi_tiet ?? [];
  const trangThaiKey = TRANG_THAI_KEY[po.trang_thai];
  const coMucDich = cotCoDuLieu(chiTiet, (c) => c.muc_dich_su_dung);
  const tongTien = chiTiet.reduce((s, c) => s + (Number(c.thanh_tien) || 0), 0);
  const hienVat = coVat(po.vat_phan_tram);
  const { tienVat, tongSauVat } = tinhVatDon(tongTien, po.vat_phan_tram);
  // STT, DM KT, Danh mục, Nhóm chi tiết, Phân loại, Tên hàng, ĐVT, SL, Đơn giá.
  const soCotTruocTien = 9;
  // Cột Ghi chú luôn in (ô trống để ghi tay).
  const soCotSau = (coMucDich ? 1 : 0) + 1;

  const thongTin: [string, React.ReactNode][] = [
    [t('donDatHang.form.supplier'), [po.ma_nha_cung_cap, po.ten_nha_cung_cap].filter(Boolean).join(' - ')],
    [t('donDatHang.form.warehouse'), po.ten_kho_nhan],
    [t('donDatHang.form.deliveryDate'), ngayIn(po.ngay_giao_dk)],
    [t('donDatHang.store.statusCol'), trangThaiKey ? t(`donDatHang.status.${trangThaiKey}`) : po.trang_thai],
    [t('donDatHang.form.buyer'), po.ten_nguoi_dat],
    [t('donDatHang.form.linkRequest'), po.so_phieu_de_xuat],
    [t('donDatHang.form.paymentTerms'), po.dieu_khoan_thanh_toan],
  ];

  return (
    <KhungPhieu title={t('donDatHang.preview.title')} soPhieu={po.so_po} ngay={ngayIn(po.ngay_dat)}>
      <BangThongTin rows={thongTin} />
      {po.ghi_chu?.trim() && (
        <p className="mt-2 mb-0 whitespace-pre-line break-words">
          <span className="font-semibold">{t('donDatHang.form.notes')}: </span>
          {po.ghi_chu}
        </p>
      )}

      {chiTiet.length > 0 && (
        <>
          <div className="flex items-end justify-between mt-3 mb-1">
            <p className="font-bold uppercase m-0">{t('donDatHang.form.itemsSection')}</p>
            <p className="italic text-[0.9em] m-0">{t('common.phieuIn.donViTinhDong')}</p>
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${th} text-center w-8`}>{t('common.phieuIn.stt')}</th>
                <th className={`${th} text-left`}>{t('donDatHang.chiTietTab.dmKeToanCol')}</th>
                <th className={`${th} text-left`}>{t('donDatHang.chiTietTab.categoryLevel1Col')}</th>
                <th className={`${th} text-left`}>{t('donDatHang.chiTietTab.categoryLevel2Col')}</th>
                <th className={`${th} text-left`}>{t('donDatHang.chiTietTab.classificationCol')}</th>
                <th className={`${th} text-left`}>{t('donDatHang.preview.tenHang')}</th>
                <th className={`${th} text-center w-14`}>{t('common.phieuIn.dvt')}</th>
                <th className={`${th} text-right w-16`}>{t('donDatHang.form.quantity')}</th>
                <th className={`${th} text-right w-20`}>{t('donDatHang.form.unitPrice')}</th>
                <th className={`${th} text-right w-24`}>{t('donDatHang.form.amount')}</th>
                {coMucDich && <th className={`${th} text-left`}>{t('donDatHang.chiTietTab.purposeOfUseCol')}</th>}
                <th className={`${th} text-left`}>{t('donDatHang.form.note')}</th>
              </tr>
            </thead>
            <tbody>
              {chiTiet.map((ct, idx) => (
                <tr key={ct.id}>
                  <td className={`${td} text-center`}>{idx + 1}</td>
                  <td className={`${td} text-[0.9em]`}>{ct.ten_danh_muc_ke_toan}</td>
                  <td className={`${td} text-[0.9em]`}>{ct.ten_danh_muc_cap1}</td>
                  <td className={`${td} text-[0.9em]`}>{ct.ten_danh_muc_cap2}</td>
                  <td className={`${td} text-[0.9em]`}>{ct.phan_loai}</td>
                  <td className={td}>{ct.ten_hang}</td>
                  <td className={`${td} text-center`}>{ct.don_vi_tinh}</td>
                  <td className={`${td} text-right tabular-nums`}>{formatNumberVN(ct.so_luong)}</td>
                  <td className={`${td} text-right tabular-nums`}>{tien(ct.don_gia)}</td>
                  <td className={`${td} text-right tabular-nums font-medium`}>{tien(ct.thanh_tien)}</td>
                  {coMucDich && <td className={`${td} text-[0.9em]`}>{ct.muc_dich_su_dung}</td>}
                  <td className={`${td} text-[0.9em]`}>{ct.ghi_chu}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="break-inside-avoid">
              <tr className="bg-gray-100 font-bold">
                <td colSpan={soCotTruocTien} className={td}>
                  {t('common.phieuIn.tongCong')}
                </td>
                <td className={`${td} text-right tabular-nums`}>{tien(tongTien)}</td>
                {soCotSau > 0 && <td colSpan={soCotSau} className={td} />}
              </tr>
              {hienVat && (
                <>
                  <tr className="font-semibold">
                    <td colSpan={soCotTruocTien} className={td}>
                      {t('donDatHang.vat.dongVat', { phanTram: nhanPhanTramVat(po.vat_phan_tram) })}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{tien(tienVat)}</td>
                    {soCotSau > 0 && <td colSpan={soCotSau} className={td} />}
                  </tr>
                  <tr className="bg-gray-100 font-bold">
                    <td colSpan={soCotTruocTien} className={td}>
                      {t('donDatHang.vat.tongSauVat')}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{tien(tongSauVat)}</td>
                    {soCotSau > 0 && <td colSpan={soCotSau} className={td} />}
                  </tr>
                </>
              )}
            </tfoot>
          </table>
          {tongSauVat > 0 && (
            <p className="mt-1 mb-0 break-inside-avoid">
              <span className="font-semibold">{t('common.phieuIn.bangChu')}: </span>
              <span className="italic">{soTienBangChu(tongSauVat)}</span>
            </p>
          )}
        </>
      )}

      <HangKyTen
        className="mt-6"
        labels={[
          { label: t('donDatHang.preview.signNguoiDat'), ten: po.ten_nguoi_dat },
          t('common.phieuIn.ky.keToan'),
          { label: t('common.phieuIn.ky.nguoiDuyet'), ten: po.ten_nguoi_duyet },
          t('donDatHang.preview.signNhaCungCap'),
        ]}
      />
    </KhungPhieu>
  );
};

export default DonDatHangPreviewContent;

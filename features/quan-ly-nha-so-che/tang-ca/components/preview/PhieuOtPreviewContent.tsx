/** Nội dung MỘT liên phiếu đăng ký & xác nhận OT — A4 dọc, khung chuẩn hệ thống. */
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  BangThongTin,
  HangKyTen,
  KhungPhieu,
  TieuDeMuc,
} from '../../../../../components/shared/phieu-in/PhieuInParts';
import { formatDateTimeShort, formatNumberVN, formatYmdToDisplay } from '../../../../../lib/utils';
import { laNopTre, soGioOtDuKien, suatComTheoGio } from '../../core/phieu-ot';
import type { FarmTangCaDangKy } from '../../core/types';
import type { useThucTePhieuOt } from '../../hooks/use-phieu-ot';

interface Props {
  phieu: FarmTangCaDangKy;
  thucTe: ReturnType<typeof useThucTePhieuOt>;
}

const so = (n: number | null | undefined, max = 1) => (n == null ? '—' : formatNumberVN(n, { maxFractionDigits: max }));

const PhieuOtPreviewContent: React.FC<Props> = ({ phieu, thucTe }) => {
  const { t } = useTranslation();

  const soGio = soGioOtDuKien(phieu.gio_bat_dau_du_kien, phieu.gio_ket_thuc_du_kien);
  const tongQuanSo = phieu.qs_san_xuat + phieu.qs_ngoai_sx;
  const suatDeXuat = suatComTheoGio(soGio, tongQuanSo, thucTe.nguongGio);
  const tongBuongRot = phieu.buong_ton_nha_cho + phieu.buong_sap_ve;
  const tpThemThucTe = thucTe.thungCaNgay != null ? thucTe.thungCaNgay - phieu.tp_thung_15h : null;

  const thongTin: [string, React.ReactNode][] = [
    [t('tangCa.phieu.form.farm'), phieu.ten_chi_nhanh],
    [t('tangCa.phieu.form.ngay'), formatYmdToDisplay(phieu.ngay)],
    [t('tangCa.phieu.form.trangThai'), t(`tangCa.trangThai.${phieu.trang_thai}`)],
    [t('tangCa.preview.nguoiLap'), phieu.ten_nguoi_tao],
    [
      t('tangCa.phieu.form.tgGui'),
      phieu.tg_gui_duyet
        ? `${formatDateTimeShort(phieu.tg_gui_duyet)}${laNopTre(phieu.ngay, phieu.tg_gui_duyet) ? ` (${t('tangCa.preview.nopTre')})` : ''}`
        : null,
    ],
    [t('tangCa.phieu.form.nguoiDuyet'), phieu.ten_nguoi_duyet],
    [t('tangCa.phieu.form.tgDuyet'), phieu.tg_duyet ? formatDateTimeShort(phieu.tg_duyet) : null],
  ];
  if (phieu.ly_do_khong_duyet) {
    thongTin.push([t('tangCa.phieu.form.lyDo'), phieu.ly_do_khong_duyet]);
  }

  const muc1: [string, React.ReactNode][] = [
    [t('tangCa.phieu.f.tp15h'), so(phieu.tp_thung_15h, 0)],
    [t('tangCa.phieu.f.buongTon'), so(phieu.buong_ton_nha_cho, 0)],
    [t('tangCa.phieu.f.buongSapVe'), so(phieu.buong_sap_ve, 0)],
    [t('tangCa.phieu.f.tongBuongRot'), so(tongBuongRot, 0)],
    [t('tangCa.phieu.f.thungMoiBuong'), so(phieu.thung_moi_buong, 4)],
    [t('tangCa.phieu.f.thungDuKienThem'), so(phieu.thung_du_kien_them, 0)],
    [t('tangCa.phieu.f.nsChuan'), so(phieu.ns_chuan, 2)],
    [t('tangCa.phieu.f.gioBatDau'), phieu.gio_bat_dau_du_kien || '—'],
    [t('tangCa.phieu.f.gioKetThuc'), phieu.gio_ket_thuc_du_kien || '—'],
    [t('tangCa.phieu.f.soGioOt'), so(soGio)],
    [t('tangCa.phieu.f.qsSx'), so(phieu.qs_san_xuat, 0)],
    [t('tangCa.phieu.f.qsNgoaiSx'), so(phieu.qs_ngoai_sx, 0)],
    [t('tangCa.phieu.f.tongQuanSo'), so(tongQuanSo, 0)],
    [t('tangCa.phieu.f.suatCom'), so(suatDeXuat, 0)],
  ];

  const muc2: [string, React.ReactNode][] = [
    [t('tangCa.phieu.f.gioNghi8h'), phieu.gio_nghi_8h || '—'],
    [t('tangCa.phieu.f.gioVaoOt'), phieu.gio_vao_ot || '—'],
    [t('tangCa.phieu.f.giamSat'), phieu.giam_sat_xac_nhan ? t('tangCa.preview.co') : t('tangCa.preview.khong')],
  ];

  const muc3: [string, React.ReactNode][] = [
    [t('tangCa.phieu.tt.quanSo'), thucTe.coBcnc ? so(thucTe.quanSo, 0) : t('tangCa.phieu.tt.chuaCo')],
    [t('tangCa.phieu.tt.gioOt'), thucTe.coBcnc ? so(thucTe.gioOt) : t('tangCa.phieu.tt.chuaCo')],
    [t('tangCa.phieu.tt.suat'), thucTe.coBcnc ? so(thucTe.suat, 0) : t('tangCa.phieu.tt.chuaCo')],
    [
      t('tangCa.phieu.tt.thungCaNgay'),
      thucTe.thungCaNgay != null ? so(thucTe.thungCaNgay, 0) : t('tangCa.phieu.tt.chuaCo'),
    ],
    [
      t('tangCa.phieu.tt.tpThem'),
      tpThemThucTe != null ? so(tpThemThucTe, 0) : t('tangCa.phieu.tt.chuaCo'),
    ],
  ];

  const khoiAnh = (label: string, urls: string[]) => (
    <div className="break-inside-avoid mt-2">
      <p className="font-semibold m-0 mb-1">{label}</p>
      {urls.length === 0 ? (
        <p className="text-[0.9em] italic text-gray-500 m-0">{t('tangCa.preview.chuaCoAnh')}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {urls.map((src, i) => (
            <div key={src + i} className="aspect-[16/9] border border-gray-300 overflow-hidden">
              <img src={src} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <KhungPhieu
      title={t('tangCa.preview.title')}
      subtitle={phieu.ten_chi_nhanh ?? undefined}
      ngay={formatYmdToDisplay(phieu.ngay)}
    >
      <TieuDeMuc>{t('tangCa.preview.thongTin')}</TieuDeMuc>
      <BangThongTin rows={thongTin} />

      <TieuDeMuc>{t('tangCa.phieu.muc1')}</TieuDeMuc>
      <BangThongTin rows={muc1} />

      <TieuDeMuc>{t('tangCa.phieu.muc2')}</TieuDeMuc>
      <BangThongTin rows={muc2} />
      <p className="mt-2 whitespace-pre-line break-inside-avoid">
        <span className="font-semibold">{t('tangCa.phieu.f.ghiChu')}:</span> {phieu.ghi_chu || '—'}
      </p>
      {khoiAnh(t('tangCa.phieu.f.anhNghi8h'), phieu.anh_nghi_8h_urls ?? [])}
      {khoiAnh(t('tangCa.phieu.f.anhVaoOt'), phieu.anh_vao_ot_urls ?? [])}

      <TieuDeMuc>{t('tangCa.phieu.muc3')}</TieuDeMuc>
      {!thucTe.coBcnc && (
        <p className="mb-1 text-[0.9em] italic text-gray-600">{t('tangCa.phieu.tt.chuaBcnc')}</p>
      )}
      <BangThongTin rows={muc3} />

      <HangKyTen
        className="mt-auto pt-2"
        labels={[
          { label: t('tangCa.preview.nguoiLap'), ten: phieu.ten_nguoi_tao },
          { label: t('tangCa.preview.giamSat') },
          { label: t('tangCa.preview.nguoiDuyet'), ten: phieu.ten_nguoi_duyet },
        ]}
      />
    </KhungPhieu>
  );
};

export default PhieuOtPreviewContent;
